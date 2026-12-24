import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// No GitHub Actions a base acompanha o nome real do repositório.
const repositorio = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'maues-em-dados'

export default defineConfig({ base: `/${repositorio}/`, plugins: [react()] })
