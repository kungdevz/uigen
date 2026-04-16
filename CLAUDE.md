# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

UIGen is an AI-powered React component generator with live preview. Users describe components in natural language, and Claude generates React code that executes in a virtual file system with real-time preview.

**Key Concept**: All generated code lives in a VirtualFileSystem (in-memory, never written to disk). The browser transforms JSX using Babel and renders it using blob URLs with import maps.

## Development Commands

```bash
# Initial setup (install deps, generate Prisma, run migrations)
npm run setup

# Start development server (uses Turbopack)
npm run dev

# Run tests
npm test

# Run tests in watch mode
npm test -- --watch

# Build for production
npm run build

# Reset database (deletes all data)
npm run db:reset
```

## Code Style

- **Comments**: Use sparingly. Only comment complex code that isn't self-explanatory. Prefer clear naming and simple logic over explanatory comments.

## Architecture

### Virtual File System
- Core class: `VirtualFileSystem` in `src/lib/file-system.ts`
- Maintains an in-memory tree structure of files/directories
- Provides methods: createFile, updateFile, deleteFile, rename, readFile, etc.
- Serializes to JSON for database persistence
- Path normalization: all paths start with `/`, no trailing slashes except root

### AI Integration Flow
1. User sends message → `src/app/api/chat/route.ts`
2. Route reconstructs VirtualFileSystem from serialized state
3. Calls `streamText` with two AI tools:
   - `str_replace_editor` (view, create, str_replace, insert operations)
   - `file_manager` (rename, delete operations)
4. AI modifies virtual filesystem using tools
5. Response streams back to client
6. Client updates UI and triggers re-render

### AI Tools
Both tools are passed a shared VirtualFileSystem instance:
- **str_replace_editor** (`src/lib/tools/str-replace.ts`): Text editor operations
  - `view`: Display file with line numbers
  - `create`: Create new file with parent directories
  - `str_replace`: Replace all occurrences of a string
  - `insert`: Insert text at specific line number
- **file_manager** (`src/lib/tools/file-manager.ts`): File operations
  - `rename`: Rename/move files (creates parent dirs automatically)
  - `delete`: Delete files or directories recursively

### Component Generation System Prompt
Located in `src/lib/prompts/generation.tsx`:
- All projects must have `/App.jsx` as root component
- Style with Tailwind CSS (loaded via CDN in preview)
- Import local files with `@/` alias (e.g., `import Foo from '@/components/Foo'`)
- No HTML files - JSX components only

### Browser JSX Transformation
`src/lib/transform/jsx-transformer.ts` handles client-side transformation:
- Transforms JSX/TSX to plain JS using `@babel/standalone`
- Creates blob URLs for each transformed module
- Generates import map with:
  - React/ReactDOM from esm.sh
  - Local files as blob URLs
  - All path variations: `/path`, `path`, `@/path`, with/without extensions
- Handles CSS imports by collecting styles into inline `<style>` tags
- Creates placeholder modules for missing imports
- Syntax errors are displayed in preview with formatted error messages

### Preview System
`src/components/preview/PreviewFrame.tsx` renders user components:
- Generates HTML with import maps and transformed code
- Includes Tailwind CDN for styling
- ErrorBoundary wraps user components
- Displays syntax errors before attempting render
- Uses iframe with srcdoc for isolation

### Database Schema
Prisma with SQLite (`prisma/schema.prisma`):
- **User**: id, email, password (bcrypt hashed), projects relation
- **Project**: id, name, userId, messages (JSON), data (JSON), timestamps
- Generated client output: `src/generated/prisma/`

### Authentication
`src/lib/auth.ts`:
- JWT-based using `jose` library
- Cookies: `auth_token` (httpOnly, secure)
- Sessions stored in memory, expires after 30 days
- Anonymous users can work without accounts (lost on page refresh)

### React Contexts
- **FileSystemContext** (`src/lib/contexts/file-system-context.tsx`):
  - Manages VirtualFileSystem instance
  - Tracks selected file in editor
  - Handles tool call execution from AI responses
  - Provides reset functionality
- **ChatContext** (`src/lib/contexts/chat-context.tsx`):
  - Manages chat messages and AI streaming
  - Integrates with Vercel AI SDK

### Mock Provider
When `ANTHROPIC_API_KEY` is not set:
- Returns static component code instead of calling AI
- Reduced `maxSteps: 4` to prevent repetition
- See `src/lib/provider.ts`

## Testing

- Framework: Vitest with React Testing Library
- Config: `vitest.config.mts`
- Environment: jsdom
- Test files: `__tests__` directories alongside source files
- Path aliases from tsconfig automatically work via `vite-tsconfig-paths`

## File Structure Conventions

```
src/
├── app/               # Next.js App Router pages
│   ├── api/chat/      # AI streaming endpoint
│   ├── [projectId]/   # Dynamic project route
│   └── page.tsx       # Home page
├── components/        # React components
│   ├── auth/          # Auth dialogs
│   ├── chat/          # Chat UI
│   ├── editor/        # Code editor & file tree
│   ├── preview/       # Preview iframe
│   └── ui/            # shadcn/ui components
├── lib/
│   ├── contexts/      # React contexts
│   ├── prompts/       # AI system prompts
│   ├── tools/         # AI tool definitions
│   ├── transform/     # JSX transformation
│   ├── auth.ts        # Authentication
│   ├── file-system.ts # VirtualFileSystem class
│   └── prisma.ts      # Prisma client singleton
└── generated/prisma/  # Generated Prisma client
```

## Important Constraints

1. **No files written to disk**: All user-generated code lives in VirtualFileSystem only
2. **Entry point is always /App.jsx**: This is hardcoded expectation in generation prompt
3. **Import paths use @/ alias**: Resolves to root of virtual filesystem
4. **Tailwind loaded via CDN**: No build step for CSS
5. **Browser-side transformation**: Babel runs in browser, not at build time
6. **Serialization format**: VirtualFileSystem serializes to `Record<string, FileNode>` for database storage

## Common Development Tasks

### Adding a new AI tool
1. Create tool builder in `src/lib/tools/`
2. Import and register in `src/app/api/chat/route.ts` tools object
3. Handle tool calls in `FileSystemContext.handleToolCall` if UI needs to react

### Modifying file system behavior
- Edit `src/lib/file-system.ts` VirtualFileSystem class
- Update corresponding tests in `src/lib/__tests__/file-system.test.ts`
- Ensure serialization/deserialization still works

### Changing preview rendering
- Modify `src/lib/transform/jsx-transformer.ts` for transformation logic
- Edit `createPreviewHTML` for preview HTML template
- Update `src/components/preview/PreviewFrame.tsx` for iframe handling

### Adding database fields
1. Update `prisma/schema.prisma`
2. Run `npx prisma migrate dev --name description-of-change`
3. Run `npx prisma generate`
4. Update TypeScript types that reference the models
