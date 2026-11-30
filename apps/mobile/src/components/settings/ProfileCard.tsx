import { Card } from '@/components/ui';
import { useCurrentUser } from '@/hooks';
import { useAuth } from '@/providers';
import { Text, View } from '@/tw';

/** Who is signed in, at the top of settings. */
export function ProfileCard() {
  const { user: sessionUser } = useAuth();
  const { data: user } = useCurrentUser();

  // The profile endpoint carries the role; the session is what is known before
  // it answers, and after a sign-out it is simply gone.
  const displayUser = user
    ? { name: user.name ?? user.email ?? '', email: user.email ?? '', role: user.role as string }
    : sessionUser
      ? { name: sessionUser.name, email: sessionUser.email, role: undefined }
      : null;

  if (!displayUser) return null;

  return (
    <Card className="mb-6 flex-row items-center">
      <View className="mr-4 h-12 w-12 items-center justify-center rounded-full bg-surface-100 dark:bg-surface-800">
        <Text className="text-headline font-semibold text-surface-900 dark:text-surface-100">
          {(displayUser.name || displayUser.email).charAt(0).toUpperCase()}
        </Text>
      </View>
      <View className="flex-1">
        <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
          {displayUser.name}
        </Text>
        <Text className="text-footnote text-surface-500 dark:text-surface-400">
          {displayUser.email}
        </Text>
        {displayUser.role && (
          <Text className="text-caption text-surface-500 dark:text-surface-400">
            {displayUser.role.replace('_', ' ')}
          </Text>
        )}
      </View>
    </Card>
  );
}
