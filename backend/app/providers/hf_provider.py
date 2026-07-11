import requests
from typing import List, Dict, Any, Optional
from app.providers.base import ModelProvider
from app.core.config import settings

class HuggingFaceProvider(ModelProvider):
    def __init__(self):
        self.api_key = settings.HF_API_KEY
        if not self.api_key:
            import os
            self.api_key = os.getenv("HF_API_KEY")
        self.model = settings.HF_MODEL
        self.embed_model = "sentence-transformers/all-MiniLM-L6-v2"

    @property
    def provider_name(self) -> str:
        return "huggingface"

    def generate(self, prompt: str, system_prompt: Optional[str] = None, history: Optional[List[Dict[str, str]]] = None) -> str:
        # Build prompt format suitable for chat models
        # Use Standard llama3/instruct format or simple text format
        formatted_prompt = ""
        if system_prompt:
            formatted_prompt += f"<|system|>\n{system_prompt}</s>\n"
        
        if history:
            for turn in history:
                role = turn["role"]
                content = turn["content"]
                formatted_prompt += f"<|{role}|>\n{content}</s>\n"
        
        formatted_prompt += f"<|user|>\n{prompt}</s>\n<|assistant|>\n"
        
        if self.api_key:
            # Serverless Inference API
            url = f"https://api-inference.huggingface.co/models/{self.model}"
            headers = {"Authorization": f"Bearer {self.api_key}"}
            payload = {
                "inputs": formatted_prompt,
                "parameters": {
                    "max_new_tokens": 1024,
                    "temperature": 0.01,
                    "return_full_text": False
                }
            }
            try:
                response = requests.post(url, json=payload, headers=headers, timeout=60)
                response.raise_for_status()
                res_json = response.json()
                if isinstance(res_json, list) and len(res_json) > 0:
                    return res_json[0].get("generated_text", "")
                elif isinstance(res_json, dict):
                    return res_json.get("generated_text", "")
                return str(res_json)
            except Exception as e:
                raise RuntimeError(f"Hugging Face Inference API failed: {e}")
        else:
            # Local transformers pipeline fallback
            try:
                from transformers import pipeline
                import torch
                generator = pipeline("text-generation", model=self.model, device_map="auto", torch_dtype=torch.float16)
                outputs = generator(formatted_prompt, max_new_tokens=1024, temperature=0.01, do_sample=False)
                generated_text = outputs[0]["generated_text"]
                # strip the input prompt
                if generated_text.startswith(formatted_prompt):
                    generated_text = generated_text[len(formatted_prompt):]
                return generated_text
            except Exception as e:
                raise RuntimeError(f"Hugging Face local pipeline fallback failed: {e}. Provide an HF_API_KEY to use the cloud API.")

    def embed(self, texts: List[str]) -> List[List[float]]:
        if self.api_key:
            # Serverless Inference API for embeddings
            url = f"https://api-inference.huggingface.co/models/{self.embed_model}"
            headers = {"Authorization": f"Bearer {self.api_key}"}
            payload = {"inputs": texts}
            try:
                response = requests.post(url, json=payload, headers=headers, timeout=30)
                response.raise_for_status()
                res_json = response.json()
                if isinstance(res_json, list) and isinstance(res_json[0], list):
                    return res_json
                elif isinstance(res_json, list) and isinstance(res_json[0], float):
                    return [res_json]
                return res_json
            except Exception:
                pass
        
        # Local fallback using sentence-transformers
        try:
            from sentence_transformers import SentenceTransformer
            model = SentenceTransformer(self.embed_model)
            embeddings = model.encode(texts)
            return [emb.tolist() for emb in embeddings]
        except Exception as e:
            raise RuntimeError(f"Hugging Face embedding fallback failed: {e}")
