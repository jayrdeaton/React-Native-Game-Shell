import { useAutoPaperTheme } from '@rific/auto-paper'
import { ScreenFrame, useDialogAccent } from '@rific/dialogs'
import { Button } from '@rific/feedback-press'
import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { Icon, Text } from 'react-native-paper'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { usePack } from '../PackContext'
import { PageTitle } from '../seo'

const TITLE = 'Page Not Found'

// Where an address that isn't a page lands (a mistyped one, an old link into the app): the pack's +not-found route, in place of
// expo-router's own page, which is plain black and talks about routes (Jay, 2027-01-01). It says so and has one way out. Not sent Home
// on its own, which would leave a player wondering why the link they followed opened the wrong thing.
export function NotFoundScreen() {
  const pack = usePack()
  const { dark } = useAutoPaperTheme()
  const { fill, onFill } = useDialogAccent()
  const insets = useSafeAreaInsets()
  const fg = pack.foreground ?? (dark ? '#FFFFFF' : '#000000')
  const bg = pack.Backdrop ? 'transparent' : dark ? '#000000' : '#FFFFFF'

  return (
    <ScreenFrame>
      <PageTitle name={TITLE} />
      <View style={[styles.page, { backgroundColor: bg, paddingBottom: 20 + insets.bottom, paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right, paddingTop: 20 + insets.top }]}>
        <Icon source='map-marker-question-outline' size={64} color={fg} />
        <Text variant='headlineSmall' accessibilityRole='header' style={[styles.title, { color: fg }, pack.titleStyle]}>
          {TITLE}
        </Text>
        <Text variant='bodyLarge' style={[styles.text, { color: fg }]}>
          There&apos;s nothing at this address.
        </Text>
        {/* dismissTo, so a back from Home doesn't land here again. */}
        <Button mode='contained' icon='home' buttonColor={fill} textColor={onFill} onPress={() => router.dismissTo('/')} style={styles.home}>
          Home
        </Button>
      </View>
    </ScreenFrame>
  )
}

const styles = StyleSheet.create({
  home: {
    marginTop: 12,
    minWidth: 128
  },
  page: {
    alignItems: 'center',
    flex: 1,
    gap: 12,
    justifyContent: 'center'
  },
  text: {
    textAlign: 'center'
  },
  title: {
    fontWeight: 'bold',
    textAlign: 'center'
  }
})
