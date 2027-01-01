/* Immutable verified app shell. Bump CACHE and run node tools/build-shell.cjs
   whenever a shell file changes. The waiting worker still needs user activation. */
const CACHE = 'masareef-v71';
// SHELL_MANIFEST_START
const SHELL_DIGESTS = {
  "./a11y.js": "3fceeec7e3bf7bdd087ce1b405ac40195657a6f3b348608e9002a9eefb7761da",
  "./app.js": "7c0435a22d536ac8de867da8a913e2683eb8f5a5f412f437df6402d803439d2d",
  "./appearance.css": "c990bb942508e3aa9a1e1922615ad3662225d8e72cfa31c1d38473b5625449d1",
  "./appearance.js": "ef2c739e189d5e5f6840bb07f4b252458178385f93a7bcee62acc7d641e742c9",
  "./apple-touch-icon.png": "ecb930384ea8e2be1cd16b9232e263da2a56325ac8e2f845a9e85b5e3dc18f86",
  "./books.js": "c08313111f8a7cd68790b3afc7cf1995db9ac7ee8c27360ecf1d16f242fdfe8a",
  "./boot.js": "6369a7dc8a61c7bed0f7523675da17d44a8bded100e4695e40277fbc7ee08c75",
  "./core.js": "25d4f117762e975087573c282570e1c752d4cd80a9a5d9a5a52ffa9c9abb5301",
  "./decor.js": "fa9d5443e6cb641d94d53ae91bc3436840ed886354c8ce02c7480d23cea187ae",
  "./fluid.js": "6479ff6c8ba7417b880e800ba1d52e856285b57ea24c3886fe261b7f4c06574c",
  "./fonts.css": "d2948d94c5d7df8b6b2655f358c0f462e587697daf709afcdd6a3808d5306da9",
  "./fonts/alexandria-arabic.woff2": "e8d8ca61d4da1a1a38b9454dbae92be589185efc7af0af6046f6a11c60476e99",
  "./fonts/alexandria-latin.woff2": "98ccec0bc3c456332f8fd0fcaf81d26a4e010b7fc093f9781938f976df9ffbc4",
  "./fonts/almarai.css": "3dbecb8b91bcc6437cb0263cea24a73f313cfa667cbaa9f5c1f8c2a6afcd2667",
  "./fonts/almarai/arabic-1.woff2": "1b7794f88e09f36029717dd5ac89214c02a0bdfef74f5ca7ebdf0cf6a837794b",
  "./fonts/almarai/arabic-3.woff2": "530903c9168cfc13d3ef363b71c042d5c887476c4454a91223309465ae89c87f",
  "./fonts/almarai/arabic-5.woff2": "006fba6fe32a900c60f154cc9e2e142bf075078dc97a94715dd9f1f5d4e4421e",
  "./fonts/almarai/arabic-7.woff2": "7acac6ae3ea4d4eeb7c9b636856c46274f5904e02caff83a545d75ebb9754faf",
  "./fonts/almarai/latin-2.woff2": "8c793a2860f2e5be6a37f13641e060bd9ee7d0322146b867c9ecc66675296cf5",
  "./fonts/almarai/latin-4.woff2": "6f289856f002502ea9cc6aa85c2fd509f8aa6c3a17b5adf08f2ccc148cfeea4f",
  "./fonts/almarai/latin-6.woff2": "53706a39de7c9d9b74032b0af6549cf9809e3f98b343ea5b054a25e10b1c2e7a",
  "./fonts/almarai/latin-8.woff2": "7f9acc49f37d11319a44ecf80edb205f11cffddcb3013a0bbbc6af46dcf12b9c",
  "./fonts/amiri.css": "7e5c9354833ad81f312ed6e49367ace9b10dae20dc87a1e845f0fa2d476d5400",
  "./fonts/amiri/arabic-1.woff2": "9abf8a10b4a2f27b698740522c9beec9ded7728aeef0738ac0d6e175bf6249d7",
  "./fonts/amiri/arabic-3.woff2": "c775d9f8c3a7cf0d0c2bb5246dd699e8c09bf6f8758e1be0b98939331b18bcce",
  "./fonts/amiri/latin-2.woff2": "d600850a2b0f3d862559d0bb040bca877e0f75cf9ee71a893bbd5089a224e3cd",
  "./fonts/amiri/latin-4.woff2": "f53eb332acb23ec7e09e2487909c56cf841d649c970084d6a74d82aa9534f737",
  "./fonts/cairo.css": "95fc241bab13aee6b2484a23a9c64ec765d256e9b9d2f8de03787a332e842641",
  "./fonts/cairo/arabic-1.woff2": "748022f50c427456ad66031e855349be3448ee1f05a5f1eb59574ebe0c686749",
  "./fonts/cairo/latin-2.woff2": "82c13cbd1352d76e97c3d335caa912ae68fecdc3949a43cf8d149eb892384c1b",
  "./fonts/ibm.css": "c92a64eb7730e1c9f7efc4135e4ef3fb75b12f85beed3e931f69075969f0e9a9",
  "./fonts/ibm/arabic-1.woff2": "441410df8013ca6c9a732c0497bb65aa6c9fc4abeb917b907a38fabe44263e2c",
  "./fonts/ibm/arabic-3.woff2": "6010e7fd0dce5d527583951750728cbe3c895efbd16aa0f809ab8c824878c9d8",
  "./fonts/ibm/arabic-5.woff2": "90aef64fea9794f232332e907d45810ab268d1a11721340025eba2a2cdb36d5c",
  "./fonts/ibm/arabic-7.woff2": "16734a5adb27b0f363e566cbbeacec480da0dc0baa19c8f0053251c2e2bc0eac",
  "./fonts/ibm/arabic-9.woff2": "04c730b4292731ccedadd5bd80756124364ae4923895145d9cd7b1f28e443de1",
  "./fonts/ibm/latin-10.woff2": "ae2d59f91ecf9f7ed279e4a1fc1a9da8170fb0ce5b9152917a8f759033f5777c",
  "./fonts/ibm/latin-2.woff2": "dde6d3b23792b89c365f557d8af5fac776118517e1aa20921a3e0ed67b1d7ef8",
  "./fonts/ibm/latin-4.woff2": "9ed8dcb02e6c7246de4c120295fafa39a7bb73085f4951a4524a07dc911069f2",
  "./fonts/ibm/latin-6.woff2": "be6a3b2e37f3ad67aa822a55ce356d28c416331c97530a1ec076c2118240ca2d",
  "./fonts/ibm/latin-8.woff2": "63f4757271e403f7baec0862f284ffaa4560ea6096ba9fe8bc6e585ca656e724",
  "./fonts/reem.css": "ef275eab1d5ea278dd54300b6f1605b26b59f8fe2e07cc155db6ca0e31d4e933",
  "./fonts/reem/arabic-1.woff2": "9eccd028ae6abe71116f7ae42cb227bc64e465d56099ffd1275f12fdce597486",
  "./fonts/reem/latin-2.woff2": "99554d5210754377fe095595168cd44ea16fa84c6c21b3a37157f58a5fd66e8a",
  "./fonts/rubik-arabic.woff2": "f5052e4870bf211fc22df5b85e791a292a77b9baef8cef1dc5a8e62a783ea1e0",
  "./fonts/rubik-latin.woff2": "691cd1d9b4c0cdf31a1dcf04259c86f92c85e69f6622abab7964d81e36890691",
  "./fonts/tajawal.css": "51cf7e6825d3b6e5cb1597773a5e114ae8d3d97bd12a80f5054a9bec2c9b35ed",
  "./fonts/tajawal/arabic-1.woff2": "5d193428e0bb76ca068ded1de74c6365adf14390d69dba944061ff6969a72977",
  "./fonts/tajawal/arabic-3.woff2": "6c9081fd00db08800850fa7d214593aa94992be5159e97557aa60197252cb95a",
  "./fonts/tajawal/arabic-5.woff2": "4255019c1cd986f7cda7869df69baf72730d61304ae14baba4acfeb13085da54",
  "./fonts/tajawal/arabic-7.woff2": "fa5e72326681abee3a4952be582e1c2c2abb27932ef262610c078ce89541f919",
  "./fonts/tajawal/arabic-9.woff2": "5fa525682b4805d95c59943bc4405b993dc9e028fd93cb96f4b50911f3b428b7",
  "./fonts/tajawal/latin-10.woff2": "00241262004f96088a827ad4c5d423dbbc0648224e1cd990e5e5ff8e912157c9",
  "./fonts/tajawal/latin-2.woff2": "d2c657214a232704251c3ad2733fefde88159c61e9b30b424502acabd6ff7427",
  "./fonts/tajawal/latin-4.woff2": "b081f7bf790678b56a2c0502651d6873cbabc09e78fe40655df15f918b1e369b",
  "./fonts/tajawal/latin-6.woff2": "9986de5db80ec050300f1cea25d651a5779ae62b91a39b5667ac23d0c7668cbb",
  "./fonts/tajawal/latin-8.woff2": "de8f431c146ab1feb612cb7ced0842ae5c4e2f12067d13db0badeca73977200b",
  "./holmes.js": "c949018a074c7582b09848c61231a095645bd02ec83ca17bc39d47c8f369a764",
  "./i18n.js": "2b1934a895f2acc9cc7e7551590526c806f7479d143608b4afc4f3731463278e",
  "./icon-192.png": "7fb0055011902c1d3031cd0ee3f400806d3232b781a0206b7d7a84869095dcff",
  "./icon-512-maskable.png": "ca1be066b172eac08d1a807f84be342a06f6c0e8c69019afbfe068119f386d95",
  "./icon-512.png": "98f12ba040d78c7ed6fffca91ba50c6b905ff2fed5375fc91b9fbaeee4aac359",
  "./index.html": "8a668d445d541a2f16f9074946a84de7f5b883798c7b135460aa494314216828",
  "./logo-mark.svg": "d3bfef20631368710d0170a8ff7306f4ad3949fd888c717ccc6a0a3286b8c160",
  "./logo.svg": "7cd08b3f2105d4f00ddca5c2b070bb491593dbcd718a748bfe5ea917aaaa5cca",
  "./manifest.json": "259f3b5fbfc2903ec20ff8228fd667fc4847445a2e464e7a67a75332d8c26397",
  "./motion.css": "221d80002bfae55f63287ced8e65e270425c73449876ec32fce657ea46561583",
  "./motion.js": "dcd25e7cebc029b18249f7a264aaef200ccb6f227a64ab4382a29e6292165d18",
  "./styles.css": "d730baca801b5575b5663a6790645485ebbb89e3eb553fcccb82880c5850eb8a",
  "./ui27.css": "b88e2187853f6fd82bfe86f7895f5dedbd7cd0c3b02a556d155f0075fb9e0a51",
  "./ui27.js": "0289b459150db62f9a55778895152fb62da09215d7990ea45baa6a6f03dc8dc5",
  "./vendor/supabase-2.58.0.min.js": "6ecf0894c8d89aee0656713e2e4305a9a1aea6519ae0659cbadaccf4b9e3d931",
  "./voice.js": "6901119cffe245b966a902aa94ff1a8bb32bd27a86b638a7da6ce79f41f1a905"
};
// SHELL_MANIFEST_END
const shellURL = path => new URL(path, self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const files = await Promise.all(Object.entries(SHELL_DIGESTS).map(async ([path, expected]) => {
      const response = await fetch(shellURL(path), {cache:'reload'});
      if(!response.ok) throw new Error('Missing shell file: ' + path);
      let bytes = await response.clone().arrayBuffer();
      if(/\.(html|js|css|json|svg)$/.test(path))
        bytes = new TextEncoder().encode(new TextDecoder().decode(bytes).replace(/\r\n/g,'\n'));
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
        .map(x => x.toString(16).padStart(2,'0')).join('');
      if(hash !== expected) throw new Error('Incomplete deployment: ' + path);
      return [path,response];
    }));
    const cache = await caches.open(CACHE);
    await Promise.all(files.map(([path,response]) => cache.put(shellURL(path),response)));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for(const key of await caches.keys()){
      if(key.startsWith('masareef-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if(event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if(req.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = Object.keys(SHELL_DIGESTS).find(p => shellURL(p) === url.origin + url.pathname);
  const appNavigation = req.mode === 'navigate' &&
    [shellURL('./'),shellURL('./index.html')].includes(url.origin + url.pathname);
  if(!path && !appNavigation) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const response = await cache.match(shellURL(appNavigation ? './index.html' : path));
    // Do not repair old cache entries using code from a newer deployment.
    return response || new Response('التحديث غير مكتمل. اتصل بالإنترنت وأعد فتح التطبيق.',
      {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  })());
});
