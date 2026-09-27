import { useState } from 'react';
import { Header } from './Header';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { ViewRouter } from './ViewRouter';
import type { View } from './nav';

export function App() {
  const [view, setView] = useState<View>('today');

  const navigate = (next: View) => {
    setView(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen flex flex-col antialiased selection:bg-azure-pale selection:text-azure-deep">
      <Header onHome={() => navigate('today')} onSealDay={() => navigate('journal')} />
      <MobileNav view={view} onNavigate={navigate} />

      <div className="flex-1 flex w-full relative">
        <Sidebar
          view={view}
          onNavigate={navigate}
          onAddHabit={() => navigate('habits')}
          onAddQuit={() => navigate('quits')}
        />
        <main
          key={view}
          className="view-in flex-1 w-full min-w-0 px-4 md:px-8 lg:px-10 py-6 md:py-8 space-y-8"
        >
          <ViewRouter view={view} />
        </main>
      </div>
    </div>
  );
}
