import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation, Outlet } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { FullLoader } from './components/UI';
import { RequireAdmin, RequireAuth, GuestOnly } from './components/RouteGuards';
import Home from './pages/Home';
import Movies from './pages/Movies';
import MovieDetails from './pages/MovieDetails';
import BookShow from './pages/BookShow';
import SeatSelection from './pages/SeatSelection';
import NotFound from './pages/NotFound';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth';

const Checkout = lazy(() => import('./pages/Checkout'));
const BookingConfirmation = lazy(() => import('./pages/BookingConfirmation'));
const MyBookings = lazy(() => import('./pages/MyBookings'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Profile = lazy(() => import('./pages/Profile'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminMovies = lazy(() => import('./pages/admin/AdminMovies'));
const AdminCinemas = lazy(() => import('./pages/admin/AdminCinemas'));
const AdminShows = lazy(() => import('./pages/admin/AdminShows'));
const AdminBookings = lazy(() => import('./pages/admin/AdminBookings'));
const AdminCustomers = lazy(() => import('./pages/admin/AdminCustomers'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function SiteLayout() {
  return (
    <>
      <Navbar />
      <div className="min-h-screen"><Outlet /></div>
      <Footer />
    </>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Suspense fallback={<div className="pt-28"><FullLoader /></div>}>
        <Routes location={location} key={location.pathname.startsWith('/admin') ? 'admin' : location.pathname}>
          <Route element={<SiteLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/movies" element={<Movies />} />
            <Route path="/movie/:id" element={<MovieDetails />} />
            <Route path="/movie/:id/book" element={<BookShow />} />
            <Route path="/show/:showId/seats" element={<SeatSelection />} />
            <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
            <Route path="/booking/:id" element={<RequireAuth><BookingConfirmation /></RequireAuth>} />
            <Route path="/bookings" element={<RequireAuth><MyBookings /></RequireAuth>} />
            <Route path="/favorites" element={<RequireAuth><Favorites /></RequireAuth>} />
            <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
          <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/admin/login" element={<Login admin />} />
          <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
            <Route index element={<Dashboard />} />
            <Route path="movies" element={<AdminMovies />} />
            <Route path="cinemas" element={<AdminCinemas />} />
            <Route path="shows" element={<AdminShows />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="customers" element={<AdminCustomers />} />
          </Route>
        </Routes>
      </Suspense>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppProvider>
          <ScrollToTop />
          <AnimatedRoutes />
          <Toaster theme="dark" position="top-center" richColors closeButton toastOptions={{ style: { background: 'rgba(19,19,24,.92)', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,.08)' } }} />
        </AppProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
