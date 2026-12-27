from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def home():
    return {"message": "My Python startup is live!"}