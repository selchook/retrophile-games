// Clover Farm is endless and has one ending (games/clover-farm/GDD.md): the player ends the day.
// The house button / H opens the day's summary (PlayScene askEndDay), END THE DAY there calls
// endDay, which saves the farm and calls endGame({ banked: true, title: DAY DONE / GÜN BİTTİ }): a banked run, dressed like a win.
const TITLE = { en: 'DAY DONE', tr: 'GÜN BİTTİ' };

export default {
  cases: [
    {
      id: 'banked',
      expect: 'banked',
      note: 'End of the day: a grown farm works for a while under the autopilot, then H opens the summary and END THE DAY saves the farm and posts its value.',
      timeout: 60000,
      run: async (t) => {
        await t.play((p) => { p.testFarm('mid'); p.hideHint(); p.auto(true); });
        await t.wait(5000);                                    // the autopilot farms for a while
        await t.play((p) => p.auto(false));
        await t.key('KeyH');                                   // the day's summary
        await t.until((p) => !!p.panel, null, 10000);
        await t.wait(600);
        await t.key('Enter');                                  // the focus starts on END THE DAY
        await t.page.waitForFunction(() => window.__ayvago.game.scene.isActive('GameOver'), null, { timeout: 20000 });
        const lang = new URL(t.page.url()).searchParams.get('lang') === 'en' ? 'en' : 'tr';
        const title = await t.game((g) => g.scene.getScene('GameOver').scene.settings.data?.title ?? null);
        if (String(title).toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en-US') !== TITLE[lang]) throw new Error(`result title "${title}", expected ${TITLE[lang]}`);
      },
    },
  ],
};
