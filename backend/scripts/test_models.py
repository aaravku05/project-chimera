import os
from dotenv import load_dotenv
load_dotenv('.env')
from google import genai
client = genai.Client(api_key=os.environ.get('CHIMERA_GOOGLE_API_KEY'))
for m in client.models.list():
    print(m.name)
