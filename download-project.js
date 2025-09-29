const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Create a simple backup of the project
function createProjectBackup() {
  const projectName = 'clausecraft-chat-app';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupName = `${projectName}-${timestamp}`;
  
  console.log(`Creating project backup: ${backupName}`);
  
  try {
    // Create backup directory
    execSync(`mkdir -p backups/${backupName}`);
    
    // Copy all source files
    execSync(`cp -r src backups/${backupName}/`);
    execSync(`cp package.json backups/${backupName}/`);
    execSync(`cp tsconfig*.json backups/${backupName}/`);
    execSync(`cp vite.config.ts backups/${backupName}/`);
    execSync(`cp tailwind.config.js backups/${backupName}/`);
    execSync(`cp postcss.config.js backups/${backupName}/`);
    execSync(`cp eslint.config.js backups/${backupName}/`);
    execSync(`cp index.html backups/${backupName}/`);
    
    // Create README with setup instructions
    const readme = `# ClauseCraft Chat Application

## Setup Instructions

1. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

2. Create .env file with your Groq API key:
   \`\`\`
   VITE_GROQ_API_KEY=your_groq_api_key_here
   \`\`\`

3. Run development server:
   \`\`\`bash
   npm run dev
   \`\`\`

## Features
- AI Chat with Groq LLM
- PDF file analysis
- Multiple conversations
- File attachments
- Streaming responses

## Tech Stack
- React + TypeScript
- Vite
- Tailwind CSS
- Groq API
- PDF.js for PDF processing
`;
    
    fs.writeFileSync(`backups/${backupName}/README.md`, readme);
    
    console.log(`Project backed up to: backups/${backupName}`);
    console.log(`You can find your project files in the backups folder`);
    
  } catch (error) {
    console.error('Error creating backup:', error.message);
  }
}

createProjectBackup();