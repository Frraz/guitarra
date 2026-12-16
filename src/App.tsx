import { createBrowserRouter, Navigate } from "react-router"

import { AppShell } from "@/components/layout/AppShell"
import { HomePage } from "@/features/home/HomePage"

/**
 * Cada tela vira um pedaço separado do bundle e só carrega quando é aberta.
 * O Início vem junto, porque é a primeira tela.
 */
export const router = createBrowserRouter([
  {
    element: <AppShell />,
    // abrir direto numa tela carregada sob demanda: fundo da madeira até o código chegar
    hydrateFallbackElement: (
      <div className="wood-grain min-h-svh bg-background" />
    ),
    children: [
      { index: true, element: <HomePage /> },
      {
        path: "afinador",
        lazy: async () => ({
          Component: (await import("@/features/tuner/TunerPage")).TunerPage,
        }),
      },
      {
        path: "metronomo",
        lazy: async () => ({
          Component: (await import("@/features/metronome/MetronomePage"))
            .MetronomePage,
        }),
      },
      {
        path: "progressoes",
        lazy: async () => ({
          Component: (await import("@/features/progressions/ProgressionsPage"))
            .ProgressionsPage,
        }),
      },
      {
        path: "progressoes/nova",
        lazy: async () => ({
          Component: (await import("@/features/progressions/ProgressionEditor"))
            .ProgressionEditor,
        }),
      },
      {
        path: "progressoes/:id",
        lazy: async () => ({
          Component: (await import("@/features/progressions/ProgressionPlayer"))
            .ProgressionPlayer,
        }),
      },
      {
        path: "progressoes/:id/editar",
        lazy: async () => ({
          Component: (await import("@/features/progressions/ProgressionEditor"))
            .ProgressionEditor,
        }),
      },
      {
        path: "solo",
        lazy: async () => ({
          Component: (await import("@/features/solo/SoloPage")).SoloPage,
        }),
      },
      {
        path: "solo/:id",
        lazy: async () => ({
          Component: (await import("@/features/solo/LeadPlayer"))
            .LeadPlayerPage,
        }),
      },
      {
        path: "repertorio",
        lazy: async () => ({
          Component: (await import("@/features/repertorio/RepertorioPage"))
            .RepertorioPage,
        }),
      },
      {
        path: "repertorio/:id",
        lazy: async () => ({
          Component: (await import("@/features/repertorio/SongPlayerPage"))
            .SongPlayerPage,
        }),
      },
      {
        path: "repertorio/:id/editar",
        lazy: async () => ({
          Component: (await import("@/features/repertorio/editor/SongEditorPage"))
            .SongEditorPage,
        }),
      },
      {
        path: "acordes",
        lazy: async () => ({
          Component: (await import("@/features/chords/ChordsPage")).ChordsPage,
        }),
      },
      {
        path: "conta",
        lazy: async () => ({
          Component: (await import("@/features/conta/AccountPage")).AccountPage,
        }),
      },
      {
        path: "admin",
        lazy: async () => ({
          Component: (await import("@/features/conta/AdminPage")).AdminPage,
        }),
      },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
])
