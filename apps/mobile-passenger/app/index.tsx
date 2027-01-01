import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';

export default function Index() {
  const { token, loading } = useAuth();
  // Wait for the saved session: redirecting before it is read sent signed-in
  // users to the sign-in page every time the app was opened.
  if (loading) return null;
  return <Redirect href={token ? '/(passenger)/' : '/(auth)/phone'} />;
}
