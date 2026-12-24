"""
CreatorFlow AI — Chatterbox TTS Microservice (Hugging Face Space)
API FastAPI qui délègue la synthèse vocale à ResembleAI/Chatterbox-Multilingual-TTS
sur Hugging Face Spaces via gradio_client (aucun téléchargement de modèle local requis).
"""

import os
import logging
import tempfile
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from gradio_client import Client, handle_file
from dotenv import load_dotenv
import uvicorn

# Charger les variables d'environnement (.env local ou backend/.env)
load_dotenv(Path(__file__).parent / ".env")
load_dotenv(Path(__file__).resolve().parents[1] / "backend" / ".env")

# ─── Logging ────────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

HF_SPACE = os.environ.get("CHATTERBOX_HF_SPACE", "ResembleAI/Chatterbox-Multilingual-TTS")
VIDEO_HF_SPACE = os.environ.get("LTX_VIDEO_HF_SPACE", "Lightricks/ltx-video-distilled")
HF_TOKEN = os.environ.get("HF_TOKEN") or None

# ─── App ────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="CreatorFlow AI — TTS Service (Hugging Face)",
    description="Microservice Chatterbox Multilingual TTS via Hugging Face Spaces",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

_client: Optional[Client] = None
_video_client: Optional[Client] = None
_default_refs: dict[str, str] = {}


def get_hf_client() -> Client:
    global _client
    if _client is None:
        logger.info(f"Connexion au Space Hugging Face : {HF_SPACE}...")
        _client = Client(HF_SPACE, token=HF_TOKEN)
        logger.info("Client Hugging Face Chatterbox prêt.")
    return _client


def get_video_hf_client() -> Client:
    global _video_client
    if _video_client is None:
        logger.info(f"Connexion au Space vidéo Hugging Face : {VIDEO_HF_SPACE}...")
        _video_client = Client(VIDEO_HF_SPACE, token=HF_TOKEN)
        logger.info("Client Hugging Face LTX-Video prêt.")
    return _video_client


def get_default_ref_audio(client: Client, language_id: str) -> str:
    """Récupère et met en cache l'audio de référence par défaut pour une langue."""
    if language_id in _default_refs and os.path.exists(_default_refs[language_id]):
        return _default_refs[language_id]
    try:
        ref_path, _ = client.predict(language_id, None, "", api_name="/on_language_change")
        if ref_path and os.path.exists(ref_path):
            _default_refs[language_id] = ref_path
            return ref_path
    except Exception as e:
        logger.warning(f"Impossible de récupérer la référence par défaut pour {language_id}: {e}")
    return "https://github.com/gradio-app/gradio/raw/main/test/test_files/audio_sample.wav"


# ─── Schémas ────────────────────────────────────────────────────────────────
class TTSRequest(BaseModel):
    text: str
    language_id: str = "fr"
    exaggeration: float = 0.5
    cfg_weight: float = 0.5
    temperature: float = 0.8
    seed: int = 0


class VideoGenRequest(BaseModel):
    prompt: str
    negative_prompt: str = "worst quality, inconsistent motion, blurry, jittery, distorted"
    width: int = 512
    height: int = 704
    duration: float = 3.0
    seed: int = 42
    randomize_seed: bool = True


def run_hf_video(
    prompt: str,
    negative_prompt: str = "worst quality, inconsistent motion, blurry, jittery, distorted",
    width: int = 512,
    height: int = 704,
    duration: float = 3.0,
    seed: int = 42,
    randomize_seed: bool = True,
) -> bytes:
    """Appelle le Space Hugging Face LTX-Video et retourne les octets MP4."""
    global _video_client
    for attempt in range(2):
        try:
            client = get_video_hf_client()
            res = client.predict(
                prompt=prompt,
                negative_prompt=negative_prompt,
                input_image_filepath=None,
                input_video_filepath=None,
                height_ui=max(256, min(1024, height)),
                width_ui=max(256, min(1024, width)),
                mode="text-to-video",
                duration_ui=max(1.0, min(5.0, duration)),
                ui_frames_to_use=9,
                seed_ui=seed,
                randomize_seed=randomize_seed,
                ui_guidance_scale=1,
                improve_texture_flag=True,
                api_name="/text_to_video",
            )
            break
        except Exception:
            if attempt == 1:
                raise
            _video_client = None

    video_info = res[0] if isinstance(res, (tuple, list)) else res
    video_path = video_info.get("video") if isinstance(video_info, dict) else video_info
    if not video_path or not Path(video_path).exists():
        raise RuntimeError(f"Fichier vidéo introuvable après prédiction HF : {res}")
    return Path(video_path).read_bytes()


def run_hf_tts(
    text: str,
    language_id: str = "fr",
    audio_prompt_path: Optional[str] = None,
    exaggeration: float = 0.5,
    cfg_weight: float = 0.5,
    temperature: float = 0.8,
    seed: int = 0,
) -> bytes:
    """Appelle le Space Hugging Face Chatterbox et retourne les octets audio."""
    global _client
    for attempt in range(2):
        try:
            client = get_hf_client()
            ref_source = audio_prompt_path or get_default_ref_audio(client, language_id)
            result_path = client.predict(
                text_input=text,
                language_id=language_id,
                audio_prompt_path_input=handle_file(ref_source),
                exaggeration_input=max(0.25, min(2.0, exaggeration)),
                temperature_input=max(0.05, min(5.0, temperature)),
                seed_num_input=seed,
                cfgw_input=max(0.2, min(1.0, cfg_weight)),
                api_name="/generate_tts_audio",
            )
            break
        except Exception:
            if attempt == 1:
                raise
            # Réinitialiser le client et le cache en cas de session expirée
            _client = None
            _default_refs.clear()

    audio_file = Path(result_path)
    if not audio_file.exists():
        raise RuntimeError(f"Fichier audio introuvable après prédiction HF : {result_path}")
    return audio_file.read_bytes()


# ─── Routes ─────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "CreatorFlow AI TTS & Video — Hugging Face Spaces",
        "space": HF_SPACE,
        "video_space": VIDEO_HF_SPACE,
        "client_ready": _client is not None,
        "video_client_ready": _video_client is not None,
    }


@app.post("/video/generate")
def generate_video(request: VideoGenRequest):
    """Génère un clip vidéo MP4 à partir d'un prompt via LTX-Video (Hugging Face Space)."""
    if not request.prompt or not request.prompt.strip():
        raise HTTPException(status_code=400, detail="Le prompt vidéo ne peut pas être vide.")

    try:
        logger.info(f"HF LTX-Video ({request.width}x{request.height}, {request.duration}s) — {request.prompt[:60]}...")
        video_bytes = run_hf_video(
            prompt=request.prompt.strip(),
            negative_prompt=request.negative_prompt,
            width=request.width,
            height=request.height,
            duration=request.duration,
            seed=request.seed,
            randomize_seed=request.randomize_seed,
        )
        return Response(
            content=video_bytes,
            media_type="video/mp4",
            headers={"Content-Disposition": "attachment; filename=ltx_scene.mp4"},
        )
    except Exception as e:
        logger.error(f"Erreur HF LTX-Video : {e}")
        raise HTTPException(status_code=502, detail=f"Erreur Hugging Face LTX-Video : {str(e)}")


@app.post("/tts")
def generate_tts(request: TTSRequest):
    """Génère un fichier audio WAV via Hugging Face Space."""
    if not request.text or not request.text.strip():
        raise HTTPException(status_code=400, detail="Le texte ne peut pas être vide.")

    if len(request.text) > 5000:
        raise HTTPException(status_code=400, detail="Texte trop long (max 5000 caractères).")

    try:
        logger.info(f"HF TTS ({request.language_id}) — {len(request.text)} caractères")
        audio_bytes = run_hf_tts(
            text=request.text.strip(),
            language_id=request.language_id or "fr",
            exaggeration=request.exaggeration,
            cfg_weight=request.cfg_weight,
            temperature=request.temperature,
            seed=request.seed,
        )
        return Response(
            content=audio_bytes,
            media_type="audio/wav",
            headers={"Content-Disposition": "attachment; filename=speech.wav"},
        )
    except Exception as e:
        logger.error(f"Erreur HF TTS : {e}")
        raise HTTPException(status_code=502, detail=f"Erreur Hugging Face TTS : {str(e)}")


@app.post("/tts/clone")
async def generate_tts_cloned(
    text: str = Form(...),
    language_id: str = Form("fr"),
    exaggeration: float = Form(0.5),
    cfg_weight: float = Form(0.5),
    temperature: float = Form(0.8),
    voice_file: UploadFile = File(...)
):
    """Génère un audio en clonant la voix d'un fichier de référence via Hugging Face Space."""
    if not text.strip():
        raise HTTPException(status_code=400, detail="Le texte ne peut pas être vide.")

    suffix = Path(voice_file.filename).suffix if voice_file.filename else ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(await voice_file.read())
        tmp_path = tmp.name

    try:
        logger.info(f"HF TTS Clone ({language_id}) — {len(text)} caractères")
        audio_bytes = run_hf_tts(
            text=text.strip(),
            language_id=language_id or "fr",
            audio_prompt_path=tmp_path,
            exaggeration=exaggeration,
            cfg_weight=cfg_weight,
            temperature=temperature,
        )
        return Response(
            content=audio_bytes,
            media_type="audio/wav",
            headers={"Content-Disposition": "attachment; filename=speech_cloned.wav"},
        )
    except Exception as e:
        logger.error(f"Erreur HF TTS clone : {e}")
        raise HTTPException(status_code=502, detail=f"Erreur Hugging Face TTS clone : {str(e)}")
    finally:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)


# ─── Lancement ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    port = int(os.environ.get("TTS_PORT", 5500))
    logger.info(f"Démarrage du service TTS Chatterbox (HF: {HF_SPACE}) sur http://localhost:{port}")
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
