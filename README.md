# UIGen

AI-powered React component generator with live preview.

## Prerequisites

- Node.js 18+
- npm

## Setup

1. **Optional** Edit `.env` and add your Anthropic API key:

```
ANTHROPIC_API_KEY=your-api-key-here
```

The project will run without an API key. Rather than using a LLM to generate components, static code will be returned instead.

2. Install dependencies and initialize database

```bash
npm run setup
```

This command will:

- Install all dependencies
- Generate Prisma client
- Run database migrations

## Running the Application

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Usage

1. Sign up or continue as anonymous user
2. Describe the React component you want to create in the chat
3. View generated components in real-time preview
4. Switch to Code view to see and edit the generated files
5. Continue iterating with the AI to refine your components

## Features

- AI-powered component generation using Claude
- Live preview with hot reload
- Virtual file system (no files written to disk)
- Syntax highlighting and code editor
- Component persistence for registered users
- Export generated code

## Tech Stack

- Next.js 15 with App Router
- React 19
- TypeScript
- Tailwind CSS v4
- Prisma with SQLite
- Anthropic Claude AI
- Vercel AI SDK

## About this Course
This course covers Claude Code, a command-line AI assistant that uses language models to perform development tasks. You'll learn how Claude Code reads files, executes commands, and modifies code through its tool system, along with techniques for managing context, creating custom workflows, extending Claude Code with hooks, and integrating with external services.

## By the end of this course, you'll be able to:

- Use Claude Code's core tools for file manipulation, command execution, and code analysis
- Manage context effectively using /init, Claude.md files, and @ mentions
- Control conversation flow with a variety of hotkeys and commands
- Enable Plan Mode and Thinking Mode for complex tasks requiring deeper analysis
- Create custom commands for automating repetitive development workflows
- Extend Claude Code with MCP servers to add browser automation and other capabilities
- Set up GitHub integration for automated PR reviews and issue handling
- Write hooks to add additional behavior into Claude Code

Prerequisites
- Basic familiarity with command line interfaces
- Access to Claude Code and an API key