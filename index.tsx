import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import Home from "./components/Home";
import { AppShell } from "./components/ui/app-shell";
import { Skeleton } from "./components/ui/skeleton";
import { Toaster, toast } from "./components/ui/sonner";

function App() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    AppFold.ready().then(() => setStatus("ready")).catch(() => setStatus("error"));
  }, []);

  useEffect(() => {
    if (status !== "ready") return;
    return AppFold.db.onRefused(({ table }) => {
      if (table === "results") toast.error("A change could not sync");
    });
  }, [status]);

  if (status === "loading") return <Skeleton className="m-6 h-36 max-w-sm" aria-label="Opening Root Winners" />;
  if (status === "error") return <p className="p-6">Root Winners could not open. Try reopening the app.</p>;

  return (
    <>
      <AppShell
        screens={[{ value: "results", label: "Results", content: <Home /> }]}
        value="results"
        onValueChange={() => {}}
      />
      <Toaster />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
