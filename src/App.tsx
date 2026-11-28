import { createBrowserRouter, Navigate } from "react-router"

import { AppShell } from "@/components/layout/AppShell"
import { ChordsPage } from "@/features/chords/ChordsPage"
import { HomePage } from "@/features/home/HomePage"
import { MetronomePage } from "@/features/metronome/MetronomePage"
import { ProgressionEditor } from "@/features/progressions/ProgressionEditor"
import { ProgressionPlayer } from "@/features/progressions/ProgressionPlayer"
import { ProgressionsPage } from "@/features/progressions/ProgressionsPage"
import { LeadPlayerPage } from "@/features/solo/LeadPlayer"
import { SoloPage } from "@/features/solo/SoloPage"
import { TunerPage } from "@/features/tuner/TunerPage"

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "afinador", element: <TunerPage /> },
      { path: "metronomo", element: <MetronomePage /> },
      { path: "progressoes", element: <ProgressionsPage /> },
      { path: "progressoes/nova", element: <ProgressionEditor /> },
      { path: "progressoes/:id", element: <ProgressionPlayer /> },
      { path: "progressoes/:id/editar", element: <ProgressionEditor /> },
      { path: "solo", element: <SoloPage /> },
      { path: "solo/:id", element: <LeadPlayerPage /> },
      { path: "acordes", element: <ChordsPage /> },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
])
