/* 20261203 店家設定檔（多店 10 分鐘換皮）
 * 換一家新店 Demo：只要改這支檔（店名、顏色、電話、LINE、公告…），其他程式不用動。
 * 這裡只能放「公開」資料：不要放密碼、LINE token、client secret。
 * 客人頁（index.html）與接單頁（staff.html）都會讀；讀不到這支檔時，頁面照原本寫死的蓮緣資料運作。 */
(function (W, D) {
  var C = {
    shopName: '蓮緣素食餐坊',          // 頁首、首頁大標
    shortName: '蓮緣素食',             // 接單頁、標籤上的店名
    subtitle: '純素便當・手工素餃・港式蘿蔔糕｜光復南路410號',
    address: '台北市大安區光復南路410號',
    phone: '02-2703-8823',
    taxId: '98919314',
    announcement: '',                  // 首頁公告（空白＝不顯示），例如：'本週六公休一天'
    hours: ['週一到六 10:00–14:00、16:00–20:00（中間休息）', '週日休息，初一、十五照常營業', '晚上 19:30 後不接便當訂單'],
    pickupLeadMin: 10,                 // 預設取餐間隔：最早可取＝現在＋N 分鐘
    lineOA: '@522ociyo',               // 店家官方 LINE（客人送單用）
    lineAddUrl: 'https://line.me/R/ti/p/@522ociyo',
    facebook: 'https://www.facebook.com/share/1A3B28e88U/',
    theme: {                           // 主色系（套用到 CSS 變數）
      brand: '#3f7d3a',                // 接單頁頁首
      acc: '#2f7d3b',                  // 客人頁主色（按鈕、勾勾）
      hot: '#e0691f',                  // 客人頁強調色（價格、提醒）
      gold: '#f5b82e'
    },
    // 造訪人次＋轉換漏斗：Mac mini 訪客 API（10 分鐘同 IP 去重、CORS *）
    visitApi: {
      enabled: true,
      endpoint: 'https://mac-mini.taild7e31a.ts.net/focus/api/visit',            // POST {site}
      summary: 'https://mac-mini.taild7e31a.ts.net/focus/api/visit/summary',     // GET ?sites=a,b,c&days=7
      siteField: 'site',
      sites: { visit: 'lianyuan', cart: 'lianyuan_cart', order: 'lianyuan_order' },
      days: 7,
      timeoutMs: 4000
    },
    // 接單頁 Google 一鍵登入（Google Identity Services）：只放「公開」Client ID；空白＝自動隱藏、只用密碼
    googleClientId: '630835338806-ovovimf38a3gmpqetio80sb6i2jiqdfd.apps.googleusercontent.com',
    googleWhitelist: ['yzsueuudpwos@gmail.com'],
    // 導流：想要這套點餐系統？
    promo: {
      enabled: true,
      brand: '宇智速',
      text: '想要這套點餐系統？',
      cta: '免費試用 → 宇智速',
      url: 'https://line.me/R/ti/p/@551nbgfj'
    }
  };
  // 套主色到 CSS 變數（淺色模式；深色模式保留原本的深色色票）
  try {
    var t = C.theme || {}, css = ':root{--ly-brand:' + t.brand + ';--ly-brand-acc:' + t.acc + ';--ly-brand-hot:' + t.hot + '}' +
      'html:not([data-theme="dark"]) body.ly-ux{--acc:' + t.acc + ';--hot:' + t.hot + ';--gold:' + t.gold + '}';
    var st = D.createElement('style'); st.id = 'shop-config-css'; st.textContent = css; (D.head || D.documentElement).appendChild(st);
  } catch (e) {}
  W.LY_SHOP = C;
})(window, document);
