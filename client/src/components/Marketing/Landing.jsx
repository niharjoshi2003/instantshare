import React from 'react';
import Hero from './Hero.jsx';
import Bento from './Bento.jsx';
import HowItWorks from './HowItWorks.jsx';
import TechStack from './TechStack.jsx';
import DemoPreview from './DemoPreview.jsx';
import Footer from './Footer.jsx';
import CursorGlow from '../ui/CursorGlow.jsx';

const GITHUB_URL = 'https://github.com/';

export default function Landing({ onLaunch }) {
  return (
    <div className="relative min-h-screen bg-ink text-text-primary">
      <CursorGlow />
      <Hero onLaunch={onLaunch} githubUrl={GITHUB_URL} />
      <Bento />
      <HowItWorks />
      <DemoPreview onLaunch={onLaunch} />
      <TechStack />
      <Footer onLaunch={onLaunch} githubUrl={GITHUB_URL} />
    </div>
  );
}
