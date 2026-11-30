import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import './base.css'
import App from './App.tsx'
import ExperienceMotion from './components/ExperienceMotion'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user"><App /><ExperienceMotion /></MotionConfig>
  </StrictMode>,
)
