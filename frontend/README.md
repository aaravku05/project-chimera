# Chimera Frontend

This is the web-based user interface for Project Chimera, built using modern web technologies to deliver a fast, responsive, and aesthetically premium user experience.

## Tech Stack
- **Framework:** React 18
- **Build Tool:** Vite
- **Language:** TypeScript
- **Styling:** Tailwind CSS (with glassmorphism & dynamic animations)
- **Routing:** React Router v6
- **Icons:** Lucide React
- **State Management:** React Context API

## Local Setup

### Requirements
- Node.js 20+

### Installation
```bash
npm install
```

### Running the Development Server
```bash
npm run dev
```
The application will be available at `http://localhost:5173`. 
API requests to `/api` are automatically proxied to the backend running at `http://127.0.0.1:8000`.

### Production Build
```bash
npm run build
```
This generates static assets into the `dist/` folder, which can be served by Nginx or any static hosting provider.

## UI / UX Philosophy
- **Rich Aesthetics:** Adheres strictly to modern web design principles (vibrant colors, dark modes, glassmorphism).
- **Dynamic Feedback:** Subtle micro-animations improve interactivity and engagement without slowing down navigation.
- **Responsive Layout:** Automatically scales and adapts to desktop, tablet, and mobile breakpoints.
