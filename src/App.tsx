import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ThemeProvider } from "@/components/theme-provider"; // <-- NOVO IMPORT

import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import ITList from "./pages/ITList";
import ITForm from "./pages/ITForm";
import ITDetail from "./pages/ITDetail";

import FlowDiagram from "./pages/FlowDiagram";
import Setores from "./pages/Setores";
import Processos from "./pages/Processos";
import NovoProcesso from "./pages/NovoProcesso";
import ProcessoDetail from "./pages/ProcessoDetail";
import Notificacoes from "./pages/Notificacoes";
import Configuracoes from "./pages/Configuracoes";
import GerenciarUsuarios from "./pages/GerenciarUsuarios";
import GerenciaIT from "./pages/GerenciaIT";
import NotFound from "./pages/NotFound";
import AgenteIA from './pages/AgenteIA';

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    {/* ENVOLVENDO O APP COM O THEME PROVIDER */}
    <ThemeProvider defaultTheme="system" storageKey="sistema-qualidade-theme">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/its"
                element={
                  <ProtectedRoute>
                    <ITList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/its/nova"
                element={
                  <ProtectedRoute>
                    <ITForm />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/its/:id"
                element={
                  <ProtectedRoute>
                    <ITDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/its/:id/editar"
                element={
                  <ProtectedRoute>
                    <ITForm />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/diagrama"
                element={
                  <ProtectedRoute>
                    <FlowDiagram />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/setores"
                element={
                  <ProtectedRoute>
                    <Setores />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/processos"
                element={
                  <ProtectedRoute>
                    <Processos />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/processos/novo"
                element={
                  <ProtectedRoute>
                    <NovoProcesso />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/processos/editar/:processoId"
                element={
                  <ProtectedRoute>
                    <NovoProcesso />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/processos/:id"
                element={
                  <ProtectedRoute>
                    <ProcessoDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notificacoes"
                element={
                  <ProtectedRoute>
                    <Notificacoes />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/configuracoes"
                element={
                  <ProtectedRoute>
                    <Configuracoes />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/gerencia-its"
                element={
                  <ProtectedRoute>
                    <GerenciaIT />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/usuarios"
                element={
                  <ProtectedRoute>
                    <GerenciarUsuarios />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/agente-ia"
                element={
                  <ProtectedRoute>
                    <AgenteIA />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;