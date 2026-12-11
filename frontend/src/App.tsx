import { Navigate, Route, Routes } from "react-router-dom";
import { CardanoBackground } from "@/components/CardanoBackground";
import { Header } from "@/components/Header";
import { TutorialButton } from "@/components/TutorialButton";
import { Toaster } from "@/components/ui/sonner";
import { usePrefs } from "@/lib/prefs";
import Home from "@/pages/Home";
import Create from "@/pages/Create";
import Receive from "@/pages/Receive";
import Manage from "@/pages/Manage";
import Settings from "@/pages/Settings";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  const { theme } = usePrefs();
  return (
    <>
      <CardanoBackground />
      <div className="relative z-10 flex min-h-screen flex-col">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/create" element={<Create />} />
            <Route path="/receive" element={<Receive />} />
            <Route path="/manage" element={<Manage />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <TutorialButton />
      <Toaster theme={theme} richColors position="bottom-right" />
    </>
  );
}
