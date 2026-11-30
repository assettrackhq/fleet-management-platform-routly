import { cssInterop } from 'nativewind';
import {
  ActivityIndicator as RNActivityIndicator,
  FlatList as RNFlatList,
  KeyboardAvoidingView as RNKeyboardAvoidingView,
  Pressable as RNPressable,
  RefreshControl as RNRefreshControl,
  ScrollView as RNScrollView,
  Switch as RNSwitch,
  Text as RNText,
  TextInput as RNTextInput,
  View as RNView,
} from 'react-native';
import { SafeAreaView as SACSafeAreaView } from 'react-native-safe-area-context';

// Export styled components with NativeWind support
export const View = RNView;
export const Text = RNText;
export const ScrollView = RNScrollView;
export const Pressable = RNPressable;
export const TextInput = RNTextInput;
export const FlatList = RNFlatList;
export const KeyboardAvoidingView = RNKeyboardAvoidingView;
export const ActivityIndicator = RNActivityIndicator;
export const RefreshControl = RNRefreshControl;
export const Switch = RNSwitch;

// SafeAreaView from react-native-safe-area-context with cssInterop
cssInterop(SACSafeAreaView, { className: 'style' });
export const SafeArea = SACSafeAreaView;

// Re-export useful types
export type {
  PressableProps,
  ViewProps,
} from 'react-native';
