# Ascend UI

Chat interface for the [Ascend Approval Workflow Engine](../ascend) AI agent. Built with React 18 + TypeScript + Vite.

## Prerequisites

- Node.js 18+
- Ascend backend running at `http://localhost:8080`

## Quick Start

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Demo Users

| Role      | Email                  | Password    |
|-----------|------------------------|-------------|
| Admin     | admin@ascend.com       | password123 |
| Manager   | manager@ascend.com     | password123 |
| Finance   | finance@ascend.com     | password123 |
| VP        | vp@ascend.com          | password123 |
| Requester | requester@ascend.com   | password123 |

## Usage

Use the sidebar to switch between users — each user maintains an independent conversation session. The first message you send as a user automatically logs them in. Click **New chat** to start a fresh agent session for the current user.

### Example prompts by role

- **Admin** — `"Create a 2-step approval workflow for equipment purchases. Step 1: Finance, Step 2: VP."`
- **Requester** — `"I need to submit an approval request for a laptop purchase."`
- **Finance / VP** — `"What approval requests are waiting for me?"` → then `"Approve it."`

## Scripts

```bash
npm run dev      # Dev server with hot reload
npm run build    # Production build
npm run preview  # Serve the production build
```
