Next.js frontend (minimal)

This is a minimal Next.js app that calls the FastAPI backend endpoints created in
`backend/app/main.py`.

Quickstart

1) Install dependencies
   cd frontend
   npm install

2) Run in development (assumes backend running on http://localhost:8000)
   npm run dev

Notes about shadcn/ui
- The project is scaffolded as a minimal Next.js app. To integrate shadcn/ui you
  should follow their installation steps (Tailwind CSS + shadcn CLI). The UI in
  this scaffold does not require shadcn to run; shadcn integration can replace
  the simple components in `pages/index.tsx`.
