import { Redirect, useLocalSearchParams } from 'expo-router';

export default function DeepLinkJoinRedirect() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  if (code) {
    return <Redirect href={{ pathname: '/(auth)/join-invite', params: { code } }} />;
  }
  return <Redirect href="/(auth)/join-invite" />;
}
