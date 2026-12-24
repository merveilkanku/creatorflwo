# CreatorFlow AI — TTS Service (Chatterbox)

Microservice Python FastAPI qui expose Chatterbox TTS sur `http://localhost:5500`.

## Installation

```bash
cd apps/tts-service

# Créer un environnement virtuel Python (recommandé)
python -m venv .venv
.venv\Scripts\activate      # Windows
# source .venv/bin/activate  # macOS/Linux

# Installer les dépendances
pip install -r requirements.txt
```

## Lancement

```bash
# Depuis apps/tts-service (avec .venv activé)
python main.py
```

Le service démarre sur **http://localhost:5500**

## Endpoints

| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/health` | État du service et du modèle |
| POST | `/tts` | Génération vocale (JSON) |
| POST | `/tts/clone` | Clonage vocal (multipart + fichier audio) |

## Paramètres POST /tts

```json
{
  "text": "Votre texte ici",
  "exaggeration": 0.5,
  "cfg_weight": 0.5,
  "temperature": 0.8
}
```

- `exaggeration` : 0.0 (neutre) → 1.0 (très expressif)
- `cfg_weight` : guidance scale (0.0–1.0)
- `temperature` : variété de la voix (0.1–2.0)

## Notes

- Le modèle Chatterbox se télécharge au premier lancement (~2–3 GB)
- GPU CUDA recommandé pour la performance, CPU fonctionne aussi
- Le backend Express proxy les requêtes depuis `/api/voice/generate`
