# Elm

A conversational AI chat application with **git-like conversation branching/forking capabilities**. Built with Go backend and React frontend, this prototype demonstrates how conversations can branch from any message point, allowing users to explore different conversational paths while maintaining the full conversation history tree. The application uses Google's Gemini AI model for generating responses and supports document uploads and artifact generation.

## Features

- **Git-like conversation branching**: Fork conversations from any message to explore alternative discussion paths
- Thread-based conversations with full conversation tree history
- Document upload and processing with context integration
- AI-powered responses using Gemini 3 Pro Preview
- Artifact generation and storage
- GCS (Google Cloud Storage) integration for file management
- Embedded BadgerDB for persistent data storage

## Architecture

### Backend (Go)
- **Database**: BadgerDB for local key-value storage
- **Storage**: Google Cloud Storage for file management
- **AI Model**: Google Gemini 3 Pro Preview via Vertex AI
- **HTTP Server**: Standard Go net/http on port 9014

### Frontend (React + TypeScript)
- React 19 with TypeScript
- Vite for development and building
- Tailwind CSS for styling
- Lucide React for icons

## Prerequisites

- Go 1.24.3 or higher
- Node.js (for UI development)
- Google Cloud Project with:
  - Vertex AI API enabled
  - Google Cloud Storage bucket named `elm-bucket`
  - Application Default Credentials configured

## Installation

### Backend Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd elm
```

2. Install Go dependencies:
```bash
go mod download
```

3. Set up Google Cloud credentials:
```bash
gcloud auth application-default login
```

### Frontend Setup

1. Navigate to the UI directory:
```bash
cd ui
```

2. Install dependencies:
```bash
npm install
```

## Running the Application

### Start Backend Server

```bash
make run
```

Or build and run separately:
```bash
make build
./elm
```

The server will start on `http://localhost:9014`

### Start Frontend Development Server

```bash
cd ui
npm run dev
```

## API Endpoints

- `POST /api/v1/threads` - Create a new conversation thread
- `GET /api/v1/threads` - List all threads
- `GET /api/v1/threads/{threadId}` - Get a specific thread with all messages
- `POST /api/v1/threads/{threadId}/messages` - Create a new message in a thread
- `POST /api/v1/threads/{threadId}/messages/{messageId}/documents/{doc}` - Get a specific document

## Project Structure

```
.
├── main.go                  # Application entry point
├── go.mod                   # Go dependencies
├── Makefile                 # Build commands
├── elm.badger/              # BadgerDB data directory
├── pkg/
│   ├── db/                  # Database interface and BadgerDB implementation
│   ├── models/              # Data models (Thread, Message)
│   ├── routes/              # HTTP handlers
│   ├── storage/             # Storage interface and GCS implementation
│   └── utils/               # Utility functions
└── ui/                      # React frontend application
    ├── src/
    ├── package.json
    └── vite.config.ts
```

## Data Models

### Thread
- ID: Unique identifier
- Title: Thread title
- Head: ID of the most recent message
- Messages: List of all messages in the thread

### Message
- ID: Unique identifier
- ThreadId: Parent thread ID
- Content: Message text
- Role: "user" or "model"
- InputDocLinks: List of input document filenames
- Artifacts: List of generated artifact filenames
- PreviousMessageId: Parent message for branching conversations
- Children: List of child message IDs

## Development

### Building

```bash
make build
```

### Frontend Development

```bash
cd ui
npm run dev      # Start development server
npm run build    # Build for production
npm run lint     # Run ESLint
```

## Configuration

- **Port**: Default is 9014 (configurable in main.go:40)
- **Model**: Using `gemini-3-pro-preview` (configurable in pkg/routes/create_message.go:169)
- **GCS Bucket**: `elm-bucket` (configurable in main.go:22)
- **Database Path**: `./elm.badger` (configurable in main.go:16)

## License

[Add your license here]

## Contributing

[Add contribution guidelines here]
