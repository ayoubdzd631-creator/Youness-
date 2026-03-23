/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import Layout from './components/Layout';
import CanvasBackground from './components/CanvasBackground';
import Hero from './components/Hero';
import ChatInterface from './components/ChatInterface';
import News from './components/News';
import ImageGenerator from './components/ImageGenerator';
import Services from './components/Services';
import BackgroundRemover from './components/BackgroundRemover';

import History from './components/History';

export default function App() {
  const [currentView, setCurrentView] = useState<'home' | 'chat' | 'news' | 'image-gen' | 'services' | 'bg-remover' | 'history'>('home');

  return (
    <Layout onNavigate={setCurrentView}>
      <CanvasBackground />
      {currentView === 'home' ? (
        <Hero onStartChat={() => setCurrentView('chat')} />
      ) : currentView === 'chat' ? (
        <ChatInterface />
      ) : currentView === 'image-gen' ? (
        <ImageGenerator />
      ) : currentView === 'bg-remover' ? (
        <BackgroundRemover />
      ) : currentView === 'services' ? (
        <Services onNavigate={setCurrentView} />
      ) : currentView === 'history' ? (
        <History onNavigate={setCurrentView} />
      ) : (
        <News />
      )}
    </Layout>
  );
}
