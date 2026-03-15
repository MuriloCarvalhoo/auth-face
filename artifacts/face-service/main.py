import os
import sys
import base64
import json
import tempfile
import logging
from io import BytesIO

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

try:
    from flask import Flask, request, jsonify
    import numpy as np
    from PIL import Image
    from deepface import DeepFace
except ImportError as e:
    logger.error(f"Missing dependency: {e}")
    sys.exit(1)

app = Flask(__name__)


def decode_image(image_base64: str):
    """Decode a base64 image string to a PIL Image."""
    if "," in image_base64:
        image_base64 = image_base64.split(",")[1]
    image_data = base64.b64decode(image_base64)
    image = Image.open(BytesIO(image_data)).convert("RGB")
    return image


def get_embedding(image_base64: str):
    """
    Extract face embedding from a base64-encoded image.
    Returns a list of floats (the embedding vector).
    Raises an exception if no face is detected.
    """
    image = decode_image(image_base64)

    with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
        image.save(tmp.name, format="JPEG")
        tmp_path = tmp.name

    try:
        result = DeepFace.represent(
            img_path=tmp_path,
            model_name="Facenet512",
            enforce_detection=True,
            detector_backend="opencv",
        )

        if not result or len(result) == 0:
            raise ValueError("No face detected in image")

        embedding = result[0]["embedding"]
        return embedding
    finally:
        try:
            os.unlink(tmp_path)
        except Exception:
            pass


def cosine_similarity(vec1, vec2):
    """Calculate cosine similarity between two vectors."""
    a = np.array(vec1)
    b = np.array(vec2)
    dot = np.dot(a, b)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(dot / (norm_a * norm_b))


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


@app.route("/embed", methods=["POST"])
def embed():
    """
    Extract face embedding from a base64 image.
    Body: { "imageBase64": "..." }
    Returns: { "embedding": [...] }
    """
    try:
        data = request.get_json()
        if not data or "imageBase64" not in data:
            return jsonify({"error": "imageBase64 is required"}), 400

        embedding = get_embedding(data["imageBase64"])
        return jsonify({"embedding": embedding})

    except ValueError as e:
        return jsonify({"error": "no_face", "message": str(e)}), 422
    except Exception as e:
        logger.error(f"Embedding error: {e}")
        return jsonify({"error": "embedding_failed", "message": str(e)}), 500


@app.route("/compare", methods=["POST"])
def compare():
    """
    Compare a face image against a list of stored embeddings.
    Body: {
      "imageBase64": "...",
      "embeddings": [{ "id": "...", "embedding": [...] }]
    }
    Returns: { "match": { "id": "...", "similarity": 0.97 } | null }
    """
    try:
        data = request.get_json()
        if not data or "imageBase64" not in data:
            return jsonify({"error": "imageBase64 is required"}), 400

        query_embedding = get_embedding(data["imageBase64"])
        stored = data.get("embeddings", [])

        if not stored:
            return jsonify({"match": None})

        best_match = None
        best_similarity = 0.0
        THRESHOLD = 0.70

        for item in stored:
            stored_embedding = item.get("embedding")
            if not stored_embedding:
                continue
            if isinstance(stored_embedding, str):
                stored_embedding = json.loads(stored_embedding)

            similarity = cosine_similarity(query_embedding, stored_embedding)
            if similarity > best_similarity:
                best_similarity = similarity
                best_match = item.get("id")

        if best_similarity >= THRESHOLD:
            return jsonify({
                "match": {
                    "id": best_match,
                    "similarity": best_similarity
                }
            })
        else:
            return jsonify({"match": None})

    except ValueError as e:
        return jsonify({"error": "no_face", "message": str(e)}), 422
    except Exception as e:
        logger.error(f"Compare error: {e}")
        return jsonify({"error": "compare_failed", "message": str(e)}), 500


if __name__ == "__main__":
    port = int(os.environ.get("FACE_SERVICE_PORT", 5001))
    logger.info(f"Starting face service on port {port}")
    app.run(host="0.0.0.0", port=port, debug=False)
