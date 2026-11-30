import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, TextInput } from 'react-native';
import { Button, Logo } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import { useAuth } from '@/providers';
import { Pressable, SafeArea, Text, View } from '@/tw';

/**
 * Signing in.
 *
 * Email and password against Routly's own backend — the same account that
 * works on the web. The screen it replaces offered "Sign in with Auth0", an
 * identity provider this backend stopped issuing tokens for, so the button
 * could not lead anywhere.
 *
 * Accounts are created by an administrator, so there is no sign-up here and no
 * password reset the app could complete on its own. That leaves anyone without
 * an account — an App Store reviewer above all — with a form they cannot get
 * past, which is what the demo underneath it is for: the seeded fleet, no
 * backend, and Settings signs back out of it.
 */

// A minimum rather than a height: a field 48 points tall holds its own text
// only at the size this was written at, and an email typed at twice that is
// not something to lose the top half of.
const FIELD =
  'min-h-[48px] rounded-card border border-surface-300 bg-white px-4 py-3 text-body text-surface-900 ' +
  'dark:border-surface-700 dark:bg-surface-850 dark:text-surface-100';

export default function LoginScreen() {
  const palette = usePalette();
  const { t } = useTranslation();
  const { signIn, signInAsDemo, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isEnteringDemo, setIsEnteringDemo] = useState(false);
  // Off to start with: the point of masking is that someone over your shoulder
  // cannot read it, and a field that opens revealed has already failed at that.
  const [isPasswordShown, setIsPasswordShown] = useState(false);

  const isBusy = isSigningIn || isEnteringDemo || isLoading;
  const canSubmit = email.trim().length > 0 && password.length > 0 && !isBusy;

  const handleSignIn = async () => {
    if (!canSubmit) return;
    setError(null);
    setIsSigningIn(true);
    try {
      await signIn(email.trim(), password);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('auth.couldNotSignIn'));
    } finally {
      setIsSigningIn(false);
    }
  };

  // No `finally` resetting the flag: this one succeeds and the screen is
  // replaced, so clearing it would be a state update on a gone component.
  const handleDemo = async () => {
    if (isBusy) return;
    setError(null);
    setIsEnteringDemo(true);
    try {
      await signInAsDemo();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('auth.couldNotSignIn'));
      setIsEnteringDemo(false);
    }
  };

  return (
    <SafeArea className="flex-1 bg-surface-100 dark:bg-surface-950">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        {/* A sign-in form does not get wider with the screen; on a tablet an
            unbounded one puts the two fields a hand's width apart. */}
        <View className="w-full max-w-[420px] flex-1 justify-center self-center px-6">
          <View className="mb-10 items-center">
            <View className="mb-5">
              <Logo size={64} />
            </View>
            <Text className="mb-1 text-title font-semibold text-surface-900 dark:text-surface-100">
              {t('auth.title')}
            </Text>
            <Text className="text-center text-body text-surface-600 dark:text-surface-400">
              {t('auth.tagline')}
            </Text>
          </View>

          <View className="gap-4">
            <View className="gap-1.5">
              <Text className="text-subhead font-medium text-surface-700 dark:text-surface-300">
                {t('auth.email')}
              </Text>
              <TextInput
                className={FIELD}
                value={email}
                onChangeText={setEmail}
                placeholder={t('auth.emailPlaceholder')}
                placeholderTextColor={palette.textFaint}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                inputMode="email"
                returnKeyType="next"
                editable={!isSigningIn}
              />
            </View>

            <View className="gap-1.5">
              <Text className="text-subhead font-medium text-surface-700 dark:text-surface-300">
                {t('auth.password')}
              </Text>
              {/* The field and its button share a box so the button can sit
                  inside the border rather than beside it; `pr-12` is the room
                  it takes, so a long password scrolls under nothing. */}
              <View className="justify-center">
                <TextInput
                  className={`${FIELD} pr-12`}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={palette.textFaint}
                  secureTextEntry={!isPasswordShown}
                  autoCapitalize="none"
                  autoComplete="current-password"
                  returnKeyType="go"
                  onSubmitEditing={handleSignIn}
                  editable={!isSigningIn}
                />
                <Pressable
                  onPress={() => setIsPasswordShown((shown) => !shown)}
                  className="absolute right-1 h-11 w-11 items-center justify-center"
                  accessibilityRole="button"
                  accessibilityLabel={t(
                    isPasswordShown ? 'auth.hidePassword' : 'auth.showPassword'
                  )}
                >
                  <Ionicons
                    name={isPasswordShown ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={palette.textSecondary}
                  />
                </Pressable>
              </View>
            </View>

            {error && (
              <View className="rounded-card border border-danger-600/20 bg-danger-600/10 px-4 py-3 dark:border-danger-400/25 dark:bg-danger-400/15">
                <Text className="text-subhead text-danger-600 dark:text-danger-400">{error}</Text>
              </View>
            )}

            <Button
              title={isSigningIn ? t('auth.signingIn') : t('auth.signIn')}
              onPress={handleSignIn}
              disabled={!canSubmit}
              loading={isSigningIn}
              size="lg"
            />
          </View>

          <View className="mt-7 flex-row items-center gap-3">
            <View className="h-px flex-1 bg-surface-200 dark:bg-surface-750" />
            <Text className="text-footnote uppercase tracking-wide text-surface-500 dark:text-surface-400">
              {t('auth.or')}
            </Text>
            <View className="h-px flex-1 bg-surface-200 dark:bg-surface-750" />
          </View>

          <View className="mt-4 gap-2">
            <Button
              title={isEnteringDemo ? t('auth.demoOpening') : t('auth.demoSignIn')}
              onPress={handleDemo}
              variant="outline"
              disabled={isBusy}
              loading={isEnteringDemo}
              size="lg"
            />
            <Text className="text-center text-footnote text-surface-500 dark:text-surface-400">
              {t('auth.demoExplainer')}
            </Text>
          </View>

          <Text className="mt-7 text-center text-subhead text-surface-500 dark:text-surface-400">
            {t('auth.adminCreatesAccounts')}
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeArea>
  );
}
