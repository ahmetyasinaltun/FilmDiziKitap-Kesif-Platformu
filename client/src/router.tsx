import { createBrowserRouter } from 'react-router';
import { AppLayout } from './components/AppLayout';
import { AuthPage } from './pages/AuthPage';
import { BookPage } from './pages/BookPage';
import { BooksPage } from './pages/BooksPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { AboutPage } from './pages/AboutPage';
import { AuthorPage } from './pages/AuthorPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PersonPage } from './pages/PersonPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SearchPage } from './pages/SearchPage';
import { TitlePage } from './pages/TitlePage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/film/:id', element: <TitlePage type="movie" /> },
      { path: '/dizi/:id', element: <TitlePage type="tv" /> },
      { path: '/kitap', element: <BooksPage /> },
      { path: '/kitap/:id', element: <BookPage /> },
      { path: '/yazar/:id', element: <AuthorPage /> },
      { path: '/kisi/:id', element: <PersonPage /> },
      { path: '/u/:username', element: <ProfilePage /> },
      { path: '/hakkinda', element: <AboutPage /> },
      { path: '/arama', element: <SearchPage /> },
      { path: '/kesfet', element: <DiscoverPage key="movie" type="movie" /> },
      { path: '/kesfet/dizi', element: <DiscoverPage key="tv" type="tv" /> },
      { path: '/kesfet/kitap', element: <DiscoverPage key="book" type="book" /> },
      { path: '/giris', element: <AuthPage mode="login" /> },
      { path: '/kayit', element: <AuthPage mode="register" /> },
      { path: '/kutuphane', element: <LibraryPage /> },
      { path: '/eposta-dogrula', element: <VerifyEmailPage /> },
      { path: '/sifremi-unuttum', element: <ForgotPasswordPage /> },
      { path: '/sifre-sifirla', element: <ResetPasswordPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
