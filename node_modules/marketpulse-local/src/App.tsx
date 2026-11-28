import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { useEffect } from "react";
import Terminal from "@/pages/Terminal";
import MapPage from "@/pages/MapPage";
import StockPage from "@/pages/StockPage";
import PortfolioPage from "@/pages/PortfolioPage";
import NewsPage from "@/pages/NewsPage";
import CommoditiesPage from "@/pages/CommoditiesPage";
import LandingPage from "@/pages/LandingPage";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LanguageProvider } from "@/context/LanguageContext";


function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate('/landing');
  }, [user, loading, navigate]);

  if (loading || !user) return null;

  return <>{children}</>;
}


function Router() {
  return (
    <Switch>
      <Route path="/landing" component={LandingPage} />
      <Route path="/map">
        <AuthGuard><MapPage /></AuthGuard>
      </Route>
      <Route path="/stock/:symbol">
        <AuthGuard><StockPage /></AuthGuard>
      </Route>
      <Route path="/portfolio">
        <AuthGuard><PortfolioPage /></AuthGuard>
      </Route>
      <Route path="/news">
        <AuthGuard><NewsPage /></AuthGuard>
      </Route>
      <Route path="/commodities">
        <AuthGuard><CommoditiesPage /></AuthGuard>
      </Route>
      <Route path="/">
        <AuthGuard><Terminal /></AuthGuard>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
