import supabase from './supabase';

/**
 * Lance le flux OAuth Google géré par Supabase Auth.
 * Aucun secret Google ne doit être placé dans le bundle frontend.
 */
export async function signInWithGoogle(redirectUrl?: string): Promise<void> {
  const redirectTo = redirectUrl || new URL('/connexion?oauth=google', window.location.origin).toString();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    throw new Error(
      error.message.includes('provider is not enabled')
        ? 'La connexion Google n’est pas encore activée dans Supabase.'
        : `Connexion Google impossible : ${error.message}`
    );
  }
}
