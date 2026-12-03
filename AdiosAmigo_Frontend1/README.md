AdiosAmigo frontend, already pointed at your API:
  https://46b77bidek.execute-api.us-east-1.amazonaws.com   (set in .env)

Run on your laptop (best for the stage):
  npm install
  npm run dev            # development, http://localhost:5173
  npm run build && npm run preview     # production build, shows the address

Share as a link: AWS Amplify -> Host a web app -> Deploy without Git -> upload the dist folder (zipped).
Change the API later: edit .env, then npm run build again.
No .env or empty VITE_API_URL = Demo mode (scripted, no backend).
