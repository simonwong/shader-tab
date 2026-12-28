export const legalCopy = {
  en: {
    name: 'English',
    privacy: 'Privacy policy',
    licenses: 'Third-party licenses',
    date: 'Effective September 21, 2026',
    description:
      'A calm new tab with your bookmarks, personal favorites, and ambient glass effects.',
    intro:
      'Shader Tab displays bookmarks, favorites and animated backgrounds locally in your browser. The extension does not upload bookmarks, favorites or usage records to the developer or third-party servers.',
    dataHeading: 'Data used',
    data: [
      'Chrome bookmark titles, URLs, folder structure, creation dates and last-opened dates provided by Chrome: for browsing, searching and sorting.',
      'Your chosen favorite bookmark IDs and their order: for displaying favorites.',
      'Language, theme, background categories, shuffle queues, sorting, control visibility and hide delay: to save your preferences.',
      'Chrome’s existing favicon cache: to display icons for bookmarks currently shown.',
    ],
    excluded:
      'The extension does not read webpage contents, passwords, cookies or complete browsing history, or record which bookmarks you open. It has no accounts, ads, analytics or trackers.',
    permissionsHeading: 'Permissions',
    permissions: [
      'Read bookmarks and listen for changes. The extension does not create, edit or delete Chrome bookmarks.',
      'Save favorites and preferences in the current browser profile.',
      'Read Chrome’s local favicon cache. The extension does not crawl websites in bulk or use third-party icon services.',
    ],
    storageHeading: 'Storage, sharing and retention',
    storage: [
      'Favorites and preferences stay in local extension storage in this browser profile. The extension does not sync them across devices. Chrome manages its original bookmarks and its own sync features.',
      'The developer does not receive, sell, share or use this local data for advertising. It remains until you change settings, remove favorites, clear extension data or uninstall the extension. Uninstalling removes extension data, but does not delete Chrome bookmarks.',
    ],
    externalHeading: 'Websites and support',
    external: [
      'Clicking a bookmark or background source link opens the website you chose. Its own privacy policy applies; Shader Tab does not attach your favorites list or other bookmarks.',
      'If you email support, we receive the email address, message and attachments you provide, only to handle your request, not for advertising. Do not send passwords or other sensitive information. You can ask us at the same address to delete personal information in support messages, except where retention is legally required. Email is handled by an email service provider.',
    ],
    choicesHeading: 'Your choices',
    choices:
      'You can remove favorites, change preferences or hide bookmark controls in Settings, or disable or uninstall Shader Tab in Chrome. Hiding controls changes only their visibility and does not erase saved favorites or preferences.',
    updatesHeading: 'Policy updates',
    updates:
      'Updates change the effective date. Material changes to data processing will be explained before the relevant feature is enabled, with consent obtained where required.',
    contactHeading: 'Contact',
    contact: 'Shader Tab developer:',
    compliance:
      'Use and transfer of information received from Google APIs follow the Chrome Web Store User Data Policy, including its Limited Use requirements.',
    licenseIntro:
      'Thanks to the authors and contributors of these projects. Their full licenses govern copyright and usage conditions.',
    dependencies: 'Application dependencies',
    notices: 'Copyright and full license notices for bundled dependencies',
    versions: 'Version inventory',
    inventory:
      'The inventory is generated from modules included in the build, covering runtime dependencies such as React, Base UI, dnd-kit and Hugeicons.',
    backgrounds: 'Backgrounds and fonts',
    adaptations:
      "Local adaptations of ThreeUI cover rendering lifecycle, frame rate and resolution budgets, and pointer interactions. Shader Gradient's plane shaders are ported to plain WebGL without three.js.",
  },
  // zh-CN pages are published at the extension root (privacy.html, licenses.html).
  // `colon` replaces the default ': ' after permission names and the embedded-notice link.
  'zh-CN': {
    name: '简体中文',
    privacy: '隐私政策',
    licenses: '第三方许可',
    date: '生效日期：2026 年 9 月 21 日',
    description: '用动态玻璃背景、Chrome 书签与个人收藏，打造安静的新标签页。',
    colon: '：',
    intro:
      'Shader Tab 在浏览器本地展示书签、收藏和动态背景。扩展不会向开发者或第三方服务器上传书签、收藏或使用记录。',
    dataHeading: '处理哪些数据',
    data: [
      'Chrome 书签的名称、网址、文件夹结构、添加时间，以及 Chrome 提供的最近打开时间：用于浏览、搜索和排序书签。',
      '你选择的常用书签 ID 与排列顺序：用于显示收藏。',
      '语言、主题、背景类别、随机队列、排序方式、入口显示与隐藏延迟：用于保存偏好。',
      'Chrome 已有的网页图标缓存：用于显示当前展开的书签图标。',
    ],
    excluded:
      '扩展不读取网页正文、账号密码、Cookie 或完整浏览历史，不记录你打开了哪些书签。不设账户、广告、分析统计或追踪器。',
    permissionsHeading: '权限用途',
    permissions: [
      '读取并监听 Chrome 书签变化。扩展不创建、修改或删除你的 Chrome 书签。',
      '在当前浏览器配置中保存收藏和偏好。',
      '读取 Chrome 的本地图标缓存。扩展不批量抓取网站，也不调用第三方图标服务。',
    ],
    storageHeading: '存储、共享与保留',
    storage: [
      '收藏和偏好仅保存在当前浏览器配置的本地扩展存储中，不通过扩展跨设备同步。Chrome 原始书签和它自身的同步功能由 Chrome 管理。',
      '开发者不会收到、出售、共享或将这些本地数据用于广告。数据在本地保留，直到你修改设置、移除收藏、清除扩展数据或卸载扩展。卸载扩展会移除扩展自身的本地数据，不会删除 Chrome 原始书签。',
    ],
    externalHeading: '打开网站与联系支持',
    external: [
      '点击书签或背景来源链接后，浏览器会访问你选择的网站。该网站按自身隐私政策处理访问数据；Shader Tab 不向其附加你的收藏列表或其他书签。',
      '如果你主动通过邮件联系支持，我们会收到你提供的邮箱地址、邮件内容及附件，仅用于处理你的请求，不用于广告。不要在支持邮件中发送密码等敏感信息；可通过同一邮箱请求删除支持通信中你提供的个人信息，法律要求保留的情况除外。邮件由邮件服务提供商处理。',
    ],
    choicesHeading: '你的选择',
    choices:
      '你可以在设置中移除常用书签、改变偏好或隐藏书签入口，也可以在 Chrome 扩展管理页禁用或卸载 Shader Tab。隐藏入口只改变展示，不会清空已保存的收藏或偏好。',
    updatesHeading: '政策更新',
    updates:
      '政策更新时会修改生效日期。若数据处理方式发生实质变化，会在相关功能启用前作出说明，并按适用要求取得同意。',
    contactHeading: '联系',
    contact: 'Shader Tab 开发者：',
    compliance:
      '对通过 Google API 获得的信息的使用和转移遵循 Chrome Web Store 用户数据政策，包括 Limited Use 要求。',
    licenseIntro: '感谢以下项目的作者与贡献者。各项目的版权及使用条件以对应许可全文为准。',
    dependencies: '应用依赖',
    notices: '已打包依赖的版权与完整许可声明',
    versions: '版本清单',
    inventory:
      '该清单由构建时实际包含的模块生成，涵盖 React、Base UI、dnd-kit、Hugeicons 等运行时依赖。',
    backgrounds: '背景与字体',
    adaptations:
      'ThreeUI 的本地适配包括渲染生命周期、帧率和分辨率预算与指针交互。Shader Gradient 的平面着色器移植为不依赖 three.js 的原生 WebGL。',
  },
  'zh-TW': {
    name: '繁體中文',
    privacy: '隱私權政策',
    licenses: '第三方授權',
    date: '生效日期：2026 年 9 月 21 日',
    description: '以動態玻璃背景、Chrome 書籤與個人收藏，打造寧靜的新分頁。',
    intro:
      'Shader Tab 在瀏覽器本機顯示書籤、收藏與動態背景。擴充功能不會向開發者或第三方伺服器上傳書籤、收藏或使用紀錄。',
    dataHeading: '處理哪些資料',
    data: [
      'Chrome 書籤的名稱、網址、資料夾結構、加入時間及 Chrome 提供的最近開啟時間：用於瀏覽、搜尋與排序。',
      '你選擇的常用書籤 ID 與排列順序：用於顯示收藏。',
      '語言、主題、背景類別、隨機佇列、排序方式、入口顯示與隱藏延遲：用於儲存偏好。',
      'Chrome 現有的網站圖示快取：用於顯示目前展開的書籤圖示。',
    ],
    excluded:
      '擴充功能不讀取網頁正文、帳號密碼、Cookie 或完整瀏覽紀錄，也不記錄你開啟哪些書籤。不設帳戶、廣告、分析統計或追蹤器。',
    permissionsHeading: '權限用途',
    permissions: [
      '讀取並監聽 Chrome 書籤變更，不建立、修改或刪除 Chrome 書籤。',
      '在目前的瀏覽器設定檔中儲存收藏與偏好。',
      '讀取 Chrome 本機圖示快取，不批次擷取網站，也不使用第三方圖示服務。',
    ],
    storageHeading: '儲存、分享與保留',
    storage: [
      '收藏與偏好僅存在目前瀏覽器設定檔的本機擴充功能儲存空間，不由擴充功能跨裝置同步。Chrome 原始書籤與其同步功能由 Chrome 管理。',
      '開發者不會接收、出售、分享這些本機資料或將其用於廣告。資料保留至你修改設定、移除收藏、清除擴充功能資料或解除安裝。解除安裝會移除擴充功能資料，但不會刪除 Chrome 原始書籤。',
    ],
    externalHeading: '網站與支援',
    external: [
      '點擊書籤或背景來源連結會開啟你選擇的網站，該網站適用自身的隱私權政策。Shader Tab 不附加你的收藏清單或其他書籤。',
      '若你主動寄信聯絡支援，我們會收到你提供的電子郵件地址、內容與附件，僅用於處理請求，不用於廣告。請勿寄送密碼等敏感資料。你可透過同一信箱要求刪除支援通信中的個人資料，法律要求保留者除外。郵件由郵件服務供應商處理。',
    ],
    choicesHeading: '你的選擇',
    choices:
      '你可在設定中移除常用書籤、改變偏好或隱藏入口，也可在 Chrome 停用或解除安裝 Shader Tab。隱藏入口不會清除已儲存的收藏或偏好。',
    updatesHeading: '政策更新',
    updates:
      '更新時會變更生效日期。資料處理方式如有重大變化，會在相關功能啟用前說明，並依適用要求取得同意。',
    contactHeading: '聯絡',
    contact: 'Shader Tab 開發者：',
    compliance:
      '透過 Google API 取得之資訊，其使用與移轉遵循 Chrome Web Store 使用者資料政策，包括 Limited Use 要求。',
    licenseIntro: '感謝以下專案的作者與貢獻者。各專案的著作權與使用條件以授權全文為準。',
    dependencies: '應用程式相依套件',
    notices: '已打包套件的著作權與完整授權聲明',
    versions: '版本清單',
    inventory:
      '清單依建置時實際包含的模組產生，涵蓋 React、Base UI、dnd-kit、Hugeicons 等執行時套件。',
    backgrounds: '背景與字型',
    adaptations:
      'ThreeUI 的本機調整涵蓋渲染生命週期、畫格率、解析度預算與游標互動。Shader Gradient 的平面著色器移植為不依賴 three.js 的原生 WebGL。',
  },
  ja: {
    name: '日本語',
    privacy: 'プライバシーポリシー',
    licenses: 'サードパーティーライセンス',
    date: '施行日：2026 年 9 月 21 日',
    description: 'ブックマーク、お気に入り、動くガラス風背景で、落ち着いた新しいタブを。',
    intro:
      'Shader Tab はブックマーク、お気に入り、動く背景をブラウザ内で表示します。拡張機能はブックマーク、お気に入り、利用記録を開発者や第三者のサーバーへ送信しません。',
    dataHeading: '使用するデータ',
    data: [
      'Chrome ブックマークの名前、URL、フォルダ構造、追加日時、Chrome が提供する最終利用日時：閲覧、検索、並べ替えに使用します。',
      '選択したお気に入りのブックマーク ID と順序：お気に入りの表示に使用します。',
      '言語、テーマ、背景カテゴリ、抽選順序、並べ替え、ボタン表示、非表示までの時間：設定の保存に使用します。',
      'Chrome の既存の favicon キャッシュ：表示中のブックマークのアイコンに使用します。',
    ],
    excluded:
      'ウェブページ本文、パスワード、Cookie、完全な閲覧履歴は読み取りません。開いたブックマークも記録しません。アカウント、広告、利用分析、トラッカーはありません。',
    permissionsHeading: '権限の用途',
    permissions: [
      'Chrome ブックマークを読み取り、変更を検知します。作成、編集、削除はしません。',
      '現在のブラウザプロファイルにお気に入りと設定を保存します。',
      'Chrome のローカルアイコンキャッシュを読み取ります。ウェブサイトの一括取得や第三者のアイコンサービスは利用しません。',
    ],
    storageHeading: '保存・共有・保持',
    storage: [
      'お気に入りと設定は現在のブラウザプロファイルの拡張機能用ローカルストレージにのみ保存します。拡張機能による端末間同期はありません。元のブックマークと Chrome 自身の同期は Chrome が管理します。',
      '開発者はこのローカルデータを受信、販売、共有したり、広告に使用したりしません。設定変更、お気に入りの削除、拡張機能データの消去、アンインストールまで保持します。アンインストールは拡張機能のデータを削除しますが、Chrome のブックマークは削除しません。',
    ],
    externalHeading: 'ウェブサイトとサポート',
    external: [
      'ブックマークや背景の出典リンクをクリックすると、選んだサイトを開きます。そのサイトのポリシーが適用されます。Shader Tab はお気に入り一覧や他のブックマークを付加しません。',
      'サポートにメールを送ると、提供されたアドレス、本文、添付ファイルを受信します。問い合わせ対応のみに使用し、広告には使用しません。パスワード等の機密情報を送らないでください。同じアドレスで通信中の個人情報の削除を依頼できます。ただし法令で保持が必要な場合を除きます。メールはメールサービス事業者が処理します。',
    ],
    choicesHeading: '選択と管理',
    choices:
      '設定でお気に入りを削除し、設定やボタン表示を変更できます。Chrome で拡張機能を無効化または削除できます。ボタンを隠しても保存したお気に入りや設定は消えません。',
    updatesHeading: 'ポリシーの更新',
    updates:
      '更新時は施行日を変更します。データ処理に重要な変更がある場合、関連機能の有効化前に説明し、必要に応じて同意を得ます。',
    contactHeading: 'お問い合わせ',
    contact: 'Shader Tab 開発者：',
    compliance:
      'Google API から取得した情報の使用と転送は、Limited Use 要件を含む Chrome Web Store のユーザーデータポリシーに従います。',
    licenseIntro:
      '各プロジェクトの作者と貢献者に感謝します。著作権と利用条件は各ライセンス全文に従います。',
    dependencies: 'アプリの依存ライブラリ',
    notices: '同梱ライブラリの著作権とライセンス全文',
    versions: 'バージョン一覧',
    inventory:
      '一覧はビルドに含まれるモジュールから生成され、React、Base UI、dnd-kit、Hugeicons 等を含みます。',
    backgrounds: '背景とフォント',
    adaptations:
      'ThreeUI の調整は描画ライフサイクル、フレームレートと解像度の制限、ポインター操作を含みます。Shader Gradient の平面シェーダーは three.js を使わない WebGL に移植しています。',
  },
  ko: {
    name: '한국어',
    privacy: '개인정보 처리방침',
    licenses: '타사 라이선스',
    date: '시행일: 2026년 9월 21일',
    description: '북마크, 즐겨찾기와 움직이는 유리 배경으로 차분한 새 탭을 만드세요.',
    intro:
      'Shader Tab은 브라우저 안에서 북마크, 즐겨찾기, 움직이는 배경을 표시합니다. 확장 프로그램은 북마크, 즐겨찾기 또는 사용 기록을 개발자나 타사 서버에 업로드하지 않습니다.',
    dataHeading: '사용하는 데이터',
    data: [
      'Chrome 북마크 이름, URL, 폴더 구조, 추가 날짜 및 Chrome이 제공하는 최근 열람 날짜: 탐색, 검색, 정렬에 사용합니다.',
      '선택한 즐겨찾기의 북마크 ID와 순서: 즐겨찾기 표시에 사용합니다.',
      '언어, 테마, 배경 종류, 무작위 순서, 정렬, 버튼 표시 및 숨기기 지연: 설정 저장에 사용합니다.',
      'Chrome의 기존 favicon 캐시: 현재 표시 중인 북마크 아이콘에 사용합니다.',
    ],
    excluded:
      '웹페이지 본문, 비밀번호, 쿠키 또는 전체 방문 기록을 읽지 않으며 어떤 북마크를 열었는지 기록하지 않습니다. 계정, 광고, 분석 또는 추적기가 없습니다.',
    permissionsHeading: '권한 사용',
    permissions: [
      'Chrome 북마크를 읽고 변경을 감지합니다. 북마크를 만들거나 수정하거나 삭제하지 않습니다.',
      '현재 브라우저 프로필에 즐겨찾기와 설정을 저장합니다.',
      'Chrome의 로컬 아이콘 캐시를 읽습니다. 웹사이트를 일괄 수집하거나 타사 아이콘 서비스를 사용하지 않습니다.',
    ],
    storageHeading: '저장, 공유 및 보관',
    storage: [
      '즐겨찾기와 설정은 현재 브라우저 프로필의 확장 프로그램 로컬 저장소에만 보관되며 확장 프로그램을 통한 기기 간 동기화는 없습니다. 원래 북마크와 Chrome 자체 동기화는 Chrome에서 관리합니다.',
      '개발자는 이 로컬 데이터를 받거나 판매, 공유하거나 광고에 사용하지 않습니다. 설정 변경, 즐겨찾기 삭제, 확장 프로그램 데이터 삭제 또는 제거 시까지 보관합니다. 확장 프로그램을 제거하면 확장 프로그램 데이터만 삭제되며 Chrome 북마크는 삭제되지 않습니다.',
    ],
    externalHeading: '웹사이트 및 지원',
    external: [
      '북마크나 배경 출처 링크를 클릭하면 선택한 웹사이트를 엽니다. 해당 사이트의 개인정보 처리방침이 적용됩니다. Shader Tab은 즐겨찾기 목록이나 다른 북마크를 덧붙이지 않습니다.',
      '지원 이메일을 보내면 제공한 이메일 주소, 본문 및 첨부 파일을 받습니다. 요청 처리에만 사용하며 광고에는 사용하지 않습니다. 비밀번호 등 민감한 정보를 보내지 마세요. 같은 주소로 지원 메시지의 개인정보 삭제를 요청할 수 있으며 법적 보관 의무가 있으면 예외입니다. 이메일은 이메일 서비스 제공업체가 처리합니다.',
    ],
    choicesHeading: '사용자 선택',
    choices:
      '설정에서 즐겨찾기를 삭제하거나 설정을 바꾸거나 버튼을 숨길 수 있습니다. Chrome에서 확장 프로그램을 비활성화하거나 제거할 수 있습니다. 버튼을 숨겨도 저장한 즐겨찾기나 설정은 삭제되지 않습니다.',
    updatesHeading: '정책 변경',
    updates:
      '정책 변경 시 시행일을 수정합니다. 데이터 처리에 중요한 변경이 있으면 기능 활성화 전에 안내하고 필요한 동의를 받습니다.',
    contactHeading: '문의',
    contact: 'Shader Tab 개발자:',
    compliance:
      'Google API에서 받은 정보의 사용과 전송은 Limited Use 요건을 포함한 Chrome Web Store 사용자 데이터 정책을 따릅니다.',
    licenseIntro:
      '각 프로젝트의 저자와 기여자에게 감사드립니다. 저작권과 이용 조건은 해당 라이선스 전문을 따릅니다.',
    dependencies: '앱 의존성',
    notices: '포함된 의존성의 저작권 및 전체 라이선스',
    versions: '버전 목록',
    inventory:
      '실제 빌드에 포함된 모듈에서 생성한 목록으로 React, Base UI, dnd-kit, Hugeicons 등의 런타임 의존성을 포함합니다.',
    backgrounds: '배경 및 글꼴',
    adaptations:
      'ThreeUI의 로컬 수정에는 렌더링 수명 주기, 프레임 속도와 해상도 한도 및 포인터 상호작용이 포함됩니다. Shader Gradient의 평면 셰이더는 three.js 없이 WebGL로 이식했습니다.',
  },
  fr: {
    name: 'Français',
    privacy: 'Politique de confidentialité',
    licenses: 'Licences tierces',
    date: 'En vigueur le 21 septembre 2026',
    description:
      'Un nouvel onglet apaisant avec vos favoris Chrome, vos pages préférées et des effets de verre animés.',
    intro:
      'Shader Tab affiche les favoris et les arrière-plans animés localement dans votre navigateur. L’extension n’envoie pas vos favoris ni vos données d’utilisation au développeur ou à des serveurs tiers.',
    dataHeading: 'Données utilisées',
    data: [
      'Titres, URL, arborescence, dates d’ajout et de dernière ouverture fournies par Chrome : pour parcourir, rechercher et trier les favoris.',
      'Identifiants et ordre des favoris épinglés : pour les afficher.',
      'Langue, thème, catégories de fonds, files de tirage, tri, visibilité des boutons et délai de masquage : pour enregistrer vos préférences.',
      'Cache favicon existant de Chrome : pour les icônes des favoris affichés.',
    ],
    excluded:
      'L’extension ne lit ni le contenu des pages, ni les mots de passe, cookies ou historique complet, et ne consigne pas les favoris ouverts. Elle ne propose aucun compte, publicité, outil d’analyse ou traceur.',
    permissionsHeading: 'Autorisations',
    permissions: [
      'Lire les favoris Chrome et suivre leurs changements, sans les créer, modifier ou supprimer.',
      'Enregistrer les favoris épinglés et les préférences dans le profil actuel.',
      'Lire le cache local des icônes Chrome, sans collecte massive de sites ni service tiers d’icônes.',
    ],
    storageHeading: 'Stockage, partage et conservation',
    storage: [
      'Les favoris épinglés et les préférences restent dans le stockage local de l’extension du profil actuel, sans synchronisation entre appareils par l’extension. Chrome gère ses favoris d’origine et sa propre synchronisation.',
      'Le développeur ne reçoit, ne vend, ne partage ni n’utilise ces données locales pour la publicité. Elles restent jusqu’à leur modification, au retrait de favoris, à l’effacement des données ou à la désinstallation. Désinstaller supprime les données de l’extension, pas les favoris Chrome.',
    ],
    externalHeading: 'Sites et assistance',
    external: [
      'Cliquer sur un favori ou une source de fond ouvre le site choisi, soumis à sa propre politique. Shader Tab n’y joint pas votre liste de favoris ni d’autres favoris.',
      'Si vous contactez l’assistance par e-mail, nous recevons l’adresse, le message et les pièces jointes fournis, uniquement pour traiter votre demande, sans publicité. N’envoyez pas de mots de passe ou d’informations sensibles. Vous pouvez demander à la même adresse la suppression des données personnelles de vos échanges, sauf obligation légale de conservation. Un prestataire de messagerie traite les e-mails.',
    ],
    choicesHeading: 'Vos choix',
    choices:
      'Vous pouvez retirer des favoris épinglés, changer les préférences ou masquer les boutons dans les paramètres, ou désactiver et désinstaller Shader Tab dans Chrome. Masquer les boutons n’efface pas les favoris ou préférences enregistrés.',
    updatesHeading: 'Mises à jour',
    updates:
      'La date d’entrée en vigueur change lors des mises à jour. Tout changement important du traitement sera expliqué avant l’activation de la fonction, avec consentement lorsque requis.',
    contactHeading: 'Contact',
    contact: 'Développeur de Shader Tab :',
    compliance:
      'L’utilisation et le transfert des informations reçues via les API Google respectent les règles relatives aux données utilisateur du Chrome Web Store, y compris les exigences Limited Use.',
    licenseIntro:
      'Merci aux auteurs et contributeurs de ces projets. Les licences intégrales régissent les droits d’auteur et les conditions d’utilisation.',
    dependencies: 'Dépendances de l’application',
    notices: 'Droits d’auteur et licences intégrales des dépendances incluses',
    versions: 'Liste des versions',
    inventory:
      'La liste est générée à partir des modules inclus dans la compilation : React, Base UI, dnd-kit, Hugeicons et autres dépendances d’exécution.',
    backgrounds: 'Fonds et polices',
    adaptations:
      'Les adaptations locales de ThreeUI concernent le cycle de rendu, les limites de fréquence et de résolution et les interactions du pointeur. Les shaders de plan de Shader Gradient sont portés en WebGL natif, sans three.js.',
  },
  de: {
    name: 'Deutsch',
    privacy: 'Datenschutzerklärung',
    licenses: 'Drittanbieter-Lizenzen',
    date: 'Gültig ab 21. September 2026',
    description:
      'Ein ruhiger neuer Tab mit Lesezeichen, persönlichen Favoriten und animierten Glaseffekten.',
    intro:
      'Shader Tab zeigt Lesezeichen, Favoriten und animierte Hintergründe lokal im Browser. Die Erweiterung überträgt keine Lesezeichen, Favoriten oder Nutzungsdaten an den Entwickler oder Drittserver.',
    dataHeading: 'Verwendete Daten',
    data: [
      'Titel, URLs, Ordnerstruktur, Erstellungsdatum und von Chrome bereitgestellte letzte Öffnungszeit der Lesezeichen: zum Durchsuchen, Suchen und Sortieren.',
      'IDs und Reihenfolge ausgewählter Favoriten: zur Anzeige.',
      'Sprache, Design, Hintergrundkategorien, Zufallswarteschlangen, Sortierung, Schaltflächensichtbarkeit und Ausblendverzögerung: zum Speichern Ihrer Einstellungen.',
      'Vorhandener Favicon-Cache von Chrome: für Symbole der angezeigten Lesezeichen.',
    ],
    excluded:
      'Die Erweiterung liest weder Seiteninhalte noch Passwörter, Cookies oder den vollständigen Browserverlauf und protokolliert keine geöffneten Lesezeichen. Es gibt keine Konten, Werbung, Nutzungsanalyse oder Tracker.',
    permissionsHeading: 'Berechtigungen',
    permissions: [
      'Chrome-Lesezeichen lesen und Änderungen erkennen, ohne sie anzulegen, zu ändern oder zu löschen.',
      'Favoriten und Einstellungen im aktuellen Browserprofil speichern.',
      'Lokalen Symbolcache von Chrome lesen, ohne Websites massenhaft abzurufen oder Symbolanbieter Dritter zu nutzen.',
    ],
    storageHeading: 'Speicherung, Weitergabe und Aufbewahrung',
    storage: [
      'Favoriten und Einstellungen bleiben im lokalen Erweiterungsspeicher des aktuellen Profils. Die Erweiterung synchronisiert sie nicht zwischen Geräten. Chrome verwaltet seine ursprünglichen Lesezeichen und eigene Synchronisierung.',
      'Der Entwickler erhält, verkauft oder teilt diese lokalen Daten nicht und nutzt sie nicht für Werbung. Sie bleiben bis zur Änderung, Entfernung von Favoriten, Löschung der Erweiterungsdaten oder Deinstallation gespeichert. Die Deinstallation entfernt Erweiterungsdaten, keine Chrome-Lesezeichen.',
    ],
    externalHeading: 'Websites und Support',
    external: [
      'Ein Klick auf ein Lesezeichen oder eine Hintergrundquelle öffnet die gewählte Website. Deren Datenschutzerklärung gilt. Shader Tab fügt keine Favoritenliste oder anderen Lesezeichen hinzu.',
      'Bei einer Support-E-Mail erhalten wir die angegebene Adresse, Nachricht und Anhänge ausschließlich zur Bearbeitung Ihrer Anfrage, nicht für Werbung. Senden Sie keine Passwörter oder sensiblen Angaben. Sie können unter derselben Adresse die Löschung personenbezogener Daten in Support-Nachrichten verlangen, sofern keine gesetzliche Aufbewahrungspflicht besteht. Ein E-Mail-Dienstleister verarbeitet die Nachrichten.',
    ],
    choicesHeading: 'Ihre Möglichkeiten',
    choices:
      'In den Einstellungen können Sie Favoriten entfernen, Einstellungen ändern oder Schaltflächen ausblenden. In Chrome können Sie Shader Tab deaktivieren oder deinstallieren. Ausblenden löscht keine gespeicherten Favoriten oder Einstellungen.',
    updatesHeading: 'Änderungen dieser Erklärung',
    updates:
      'Bei Änderungen wird das Gültigkeitsdatum angepasst. Wesentliche Änderungen der Datenverarbeitung werden vor Aktivierung der Funktion erklärt; erforderliche Einwilligungen werden eingeholt.',
    contactHeading: 'Kontakt',
    contact: 'Shader Tab Entwickler:',
    compliance:
      'Nutzung und Übertragung von Informationen aus Google-APIs entsprechen der Nutzerdatenrichtlinie des Chrome Web Store einschließlich der Limited-Use-Anforderungen.',
    licenseIntro:
      'Vielen Dank an die Autoren und Mitwirkenden dieser Projekte. Für Urheberrechte und Nutzungsbedingungen gelten die vollständigen Lizenzen.',
    dependencies: 'Abhängigkeiten der Anwendung',
    notices: 'Urheberrechtsvermerke und vollständige Lizenzen gebündelter Abhängigkeiten',
    versions: 'Versionsübersicht',
    inventory:
      'Die Liste wird aus den tatsächlich eingebundenen Modulen erstellt und umfasst React, Base UI, dnd-kit, Hugeicons und weitere Laufzeitabhängigkeiten.',
    backgrounds: 'Hintergründe und Schriften',
    adaptations:
      'Lokale Anpassungen von ThreeUI betreffen Render-Lebenszyklus, Bildraten- und Auflösungsgrenzen sowie Zeigerinteraktionen. Die Ebenen-Shader von Shader Gradient sind ohne three.js nach WebGL portiert.',
  },
  es: {
    name: 'Español',
    privacy: 'Política de privacidad',
    licenses: 'Licencias de terceros',
    date: 'Vigente desde el 21 de septiembre de 2026',
    description:
      'Una nueva pestaña tranquila con marcadores, favoritos personales y efectos de cristal animados.',
    intro:
      'Shader Tab muestra marcadores, favoritos y fondos animados localmente en el navegador. La extensión no sube marcadores, favoritos ni registros de uso al desarrollador ni a servidores de terceros.',
    dataHeading: 'Datos utilizados',
    data: [
      'Títulos, URL, estructura de carpetas, fechas de creación y última apertura facilitadas por Chrome: para explorar, buscar y ordenar marcadores.',
      'ID y orden de los marcadores favoritos elegidos: para mostrarlos.',
      'Idioma, tema, categorías de fondo, colas de selección aleatoria, orden, visibilidad de botones y tiempo hasta ocultarlos: para guardar preferencias.',
      'Caché favicon existente de Chrome: para los iconos de los marcadores mostrados.',
    ],
    excluded:
      'La extensión no lee el contenido de páginas, contraseñas, cookies ni el historial completo, ni registra qué marcadores abres. No hay cuentas, anuncios, analítica ni rastreadores.',
    permissionsHeading: 'Permisos',
    permissions: [
      'Leer marcadores de Chrome y detectar cambios, sin crearlos, modificarlos ni eliminarlos.',
      'Guardar favoritos y preferencias en el perfil actual.',
      'Leer la caché local de iconos de Chrome, sin rastrear sitios de forma masiva ni usar servicios de iconos de terceros.',
    ],
    storageHeading: 'Almacenamiento, uso compartido y conservación',
    storage: [
      'Los favoritos y preferencias permanecen en el almacenamiento local de la extensión del perfil actual. La extensión no los sincroniza entre dispositivos. Chrome gestiona sus marcadores originales y su propia sincronización.',
      'El desarrollador no recibe, vende, comparte ni utiliza estos datos locales para publicidad. Permanecen hasta que cambies ajustes, quites favoritos, borres datos o desinstales la extensión. Desinstalar elimina los datos de la extensión, pero no los marcadores de Chrome.',
    ],
    externalHeading: 'Sitios web y soporte',
    external: [
      'Al hacer clic en un marcador o enlace de fuente del fondo se abre el sitio elegido, sujeto a su propia política. Shader Tab no adjunta tu lista de favoritos ni otros marcadores.',
      'Si envías un correo a soporte, recibimos la dirección, el mensaje y los adjuntos que facilites solo para atender tu solicitud, no para publicidad. No envíes contraseñas ni información sensible. Puedes solicitar en la misma dirección que eliminemos los datos personales de tus mensajes, salvo obligación legal de conservación. Un proveedor de correo procesa los mensajes.',
    ],
    choicesHeading: 'Tus opciones',
    choices:
      'Puedes quitar favoritos, cambiar preferencias u ocultar botones en Ajustes, o desactivar y desinstalar Shader Tab en Chrome. Ocultar botones no borra los favoritos ni las preferencias guardados.',
    updatesHeading: 'Actualizaciones',
    updates:
      'Las actualizaciones cambian la fecha de vigencia. Los cambios sustanciales en el tratamiento se explicarán antes de activar la función, recabando el consentimiento cuando sea necesario.',
    contactHeading: 'Contacto',
    contact: 'Desarrollador de Shader Tab:',
    compliance:
      'El uso y la transferencia de información recibida de las API de Google siguen la Política de Datos de Usuarios de Chrome Web Store, incluidos los requisitos de Limited Use.',
    licenseIntro:
      'Gracias a los autores y colaboradores de estos proyectos. Sus licencias completas rigen los derechos de autor y las condiciones de uso.',
    dependencies: 'Dependencias de la aplicación',
    notices: 'Derechos de autor y licencias completas de las dependencias incluidas',
    versions: 'Lista de versiones',
    inventory:
      'La lista se genera a partir de los módulos incluidos en la compilación, como React, Base UI, dnd-kit, Hugeicons y otras dependencias de ejecución.',
    backgrounds: 'Fondos y fuentes',
    adaptations:
      'Las adaptaciones locales de ThreeUI abarcan el ciclo de renderizado, límites de fotogramas y resolución e interacción del puntero. Los shaders de plano de Shader Gradient se portaron a WebGL nativo, sin three.js.',
  },
  'pt-BR': {
    name: 'Português (Brasil)',
    privacy: 'Política de privacidade',
    licenses: 'Licenças de terceiros',
    date: 'Vigente a partir de 21 de setembro de 2026',
    description:
      'Uma nova guia tranquila com seus favoritos, destaques pessoais e efeitos de vidro ambiente.',
    intro:
      'O Shader Tab exibe favoritos, destaques e fundos animados localmente no seu navegador. A extensão não envia favoritos, destaques nem registros de uso para o desenvolvedor ou para servidores de terceiros.',
    dataHeading: 'Dados utilizados',
    data: [
      'Títulos, URLs, estrutura de pastas, datas de criação e datas de última abertura dos favoritos do Chrome, fornecidos pelo Chrome: para navegação, pesquisa e ordenação.',
      'IDs dos favoritos escolhidos por você como destaques e a ordem deles: para exibir destaques.',
      'Idioma, tema, categorias de fundos, filas de ordem aleatória, ordenação, visibilidade dos controles e atraso para ocultar: para salvar suas preferências.',
      'Cache de favicons existente do Chrome: para exibir ícones dos favoritos mostrados no momento.',
    ],
    excluded:
      'A extensão não lê conteúdo de páginas da web, senhas, cookies ou histórico completo de navegação, nem registra quais favoritos você abre. Ela não possui contas, anúncios, análises nem rastreadores.',
    permissionsHeading: 'Permissões',
    permissions: [
      'Ler favoritos e detectar alterações. A extensão não cria, edita nem exclui favoritos do Chrome.',
      'Salvar destaques e preferências no perfil atual do navegador.',
      'Ler o cache local de favicons do Chrome. A extensão não faz rastreamento em massa de sites nem usa serviços de ícones de terceiros.',
    ],
    storageHeading: 'Armazenamento, compartilhamento e retenção',
    storage: [
      'Os destaques e as preferências permanecem no armazenamento local da extensão neste perfil do navegador. A extensão não os sincroniza entre dispositivos. O Chrome gerencia seus favoritos originais e seus próprios recursos de sincronização.',
      'O desenvolvedor não recebe, vende, compartilha nem usa esses dados locais para publicidade. Eles permanecem até que você altere as configurações, remova destaques, limpe os dados da extensão ou desinstale a extensão. A desinstalação remove os dados da extensão, mas não exclui os favoritos do Chrome.',
    ],
    externalHeading: 'Sites e suporte',
    external: [
      'Clicar em um favorito ou no link de origem de um fundo abre o site que você escolheu. A própria política de privacidade desse site se aplica; o Shader Tab não anexa sua lista de destaques nem outros favoritos.',
      'Se você enviar um e-mail para o suporte, recebemos o endereço de e-mail, a mensagem e os anexos fornecidos por você, apenas para atender à sua solicitação, não para publicidade. Não envie senhas nem outras informações sensíveis. Você pode nos pedir, no mesmo endereço, para excluir informações pessoais em mensagens de suporte, exceto quando a retenção for exigida por lei. O e-mail é processado por um provedor de serviços de e-mail.',
    ],
    choicesHeading: 'Suas escolhas',
    choices:
      'Você pode remover destaques, alterar preferências ou ocultar os controles de favoritos em Configurações, ou desativar ou desinstalar o Shader Tab no Chrome. Ocultar os controles altera apenas a visibilidade deles e não apaga destaques ou preferências salvos.',
    updatesHeading: 'Atualizações da política',
    updates:
      'As atualizações alteram a data de vigência. Alterações significativas no tratamento de dados serão explicadas antes que o recurso correspondente seja ativado, com a obtenção de consentimento quando exigido.',
    contactHeading: 'Contato',
    contact: 'Desenvolvedor do Shader Tab:',
    compliance:
      'O uso e a transferência de informações recebidas das APIs do Google seguem a Política de Dados do Usuário da Chrome Web Store, incluindo seus requisitos de Uso Limitado.',
    licenseIntro:
      'Agradecimentos aos autores e colaboradores destes projetos. Suas licenças completas regem os direitos autorais e as condições de uso.',
    dependencies: 'Dependências da aplicação',
    notices: 'Avisos de direitos autorais e de licenças completas das dependências empacotadas',
    versions: 'Inventário de versões',
    inventory:
      'O inventário é gerado a partir dos módulos incluídos na compilação, abrangendo dependências de tempo de execução como React, Base UI, dnd-kit e Hugeicons.',
    backgrounds: 'Fundos e fontes',
    adaptations:
      'As adaptações locais do ThreeUI abrangem ciclo de vida de renderização, orçamentos de taxa de quadros e de resolução, e interações de ponteiro. Os shaders de plano do Shader Gradient foram portados para WebGL puro sem three.js.',
  },
  ru: {
    name: 'Русский',
    privacy: 'Политика конфиденциальности',
    licenses: 'Сторонние лицензии',
    date: 'Действует с 21 сентября 2026 года',
    description:
      'Спокойная новая вкладка с вашими закладками, личным избранным и атмосферными эффектами стекла.',
    intro:
      'Shader Tab отображает закладки, избранное и анимированные фоны локально в вашем браузере. Расширение не отправляет закладки, избранное или записи об использовании разработчику или на сторонние серверы.',
    dataHeading: 'Используемые данные',
    data: [
      'Названия закладок Chrome, URL-адреса, структура папок, даты создания и даты последнего открытия, предоставляемые Chrome, — для просмотра, поиска и сортировки.',
      'Идентификаторы выбранных вами избранных закладок и их порядок — для отображения избранного.',
      'Язык, тема, категории фонов, очереди перемешивания, сортировка, видимость элементов управления и задержка скрытия — для сохранения ваших настроек.',
      'Существующий кэш фавиконов Chrome — для отображения значков показываемых в данный момент закладок.',
    ],
    excluded:
      'Расширение не читает содержимое веб-страниц, пароли, файлы cookie или полную историю просмотров, а также не записывает, какие закладки вы открываете. В нём нет учётных записей, рекламы, аналитики и трекеров.',
    permissionsHeading: 'Разрешения',
    permissions: [
      'Чтение закладок и отслеживание изменений. Расширение не создаёт, не редактирует и не удаляет закладки Chrome.',
      'Сохранение избранного и настроек в текущем профиле браузера.',
      'Чтение локального кэша фавиконов Chrome. Расширение не сканирует веб-сайты массово и не использует сторонние сервисы значков.',
    ],
    storageHeading: 'Хранение, передача и сроки хранения',
    storage: [
      'Избранное и настройки остаются в локальном хранилище расширения в этом профиле браузера. Расширение не синхронизирует их между устройствами. Chrome управляет своими исходными закладками и собственными функциями синхронизации.',
      'Разработчик не получает, не продаёт и не передаёт эти локальные данные, а также не использует их для рекламы. Они сохраняются до тех пор, пока вы не измените настройки, не уберёте закладки из избранного, не очистите данные расширения или не удалите расширение. Удаление расширения стирает данные расширения, но не удаляет закладки Chrome.',
    ],
    externalHeading: 'Веб-сайты и поддержка',
    external: [
      'Нажатие на закладку или ссылку на источник фона открывает выбранный вами веб-сайт. К нему применяется его собственная политика конфиденциальности; Shader Tab не прикрепляет ваш список избранного или другие закладки.',
      'Если вы напишете в поддержку по электронной почте, мы получим предоставленные вами адрес электронной почты, сообщение и вложения только для обработки вашего запроса, а не для рекламы. Не отправляйте пароли или другую конфиденциальную информацию. По тому же адресу вы можете попросить нас удалить персональную информацию в сообщениях в поддержку, за исключением случаев, когда хранение требуется по закону. Электронные письма обрабатываются поставщиком услуг электронной почты.',
    ],
    choicesHeading: 'Ваш выбор',
    choices:
      'Вы можете убрать закладки из избранного, изменить параметры или скрыть элементы управления закладками в «Настройках», а также отключить или удалить Shader Tab в Chrome. Скрытие элементов управления меняет только их видимость и не стирает сохранённое избранное или настройки.',
    updatesHeading: 'Обновления политики',
    updates:
      'Обновления изменяют дату вступления в силу. Существенные изменения в обработке данных будут разъяснены до включения соответствующей функции, а там, где это требуется, будет получено согласие.',
    contactHeading: 'Контакты',
    contact: 'Разработчик Shader Tab:',
    compliance:
      'Использование и передача информации, полученной из API Google, осуществляются в соответствии с Политикой в отношении пользовательских данных Интернет-магазина Chrome, включая её требования об ограниченном использовании.',
    licenseIntro:
      'Спасибо авторам и участникам этих проектов. Их полные лицензии регулируют авторские права и условия использования.',
    dependencies: 'Зависимости приложения',
    notices:
      'Уведомления об авторских правах и полные тексты лицензий для зависимостей, включённых в пакет',
    versions: 'Перечень версий',
    inventory:
      'Перечень формируется из модулей, включённых в сборку, и охватывает зависимости времени выполнения, такие как React, Base UI, dnd-kit и Hugeicons.',
    backgrounds: 'Фоны и шрифты',
    adaptations:
      'Локальные адаптации ThreeUI охватывают жизненный цикл рендеринга, бюджеты частоты кадров и разрешения, а также взаимодействие с указателем. Шейдеры плоскости Shader Gradient портированы на чистый WebGL без three.js.',
  },
  pl: {
    name: 'Polski',
    privacy: 'Polityka prywatności',
    licenses: 'Licencje stron trzecich',
    date: 'Obowiązuje od 21 września 2026 r.',
    description:
      'Spokojna nowa karta z Twoimi zakładkami, osobistymi ulubionymi i nastrojowymi efektami szkła.',
    intro:
      'Shader Tab wyświetla zakładki, ulubione oraz animowane tła lokalnie w Twojej przeglądarce. Rozszerzenie nie przesyła zakładek, ulubionych ani rejestrów użytkowania do dewelopera ani na serwery podmiotów trzecich.',
    dataHeading: 'Wykorzystywane dane',
    data: [
      'Tytuły zakładek Chrome, adresy URL, struktura folderów, daty utworzenia oraz daty ostatniego otwarcia udostępniane przez Chrome: do przeglądania, wyszukiwania i sortowania.',
      'Identyfikatory wybranych przez Ciebie ulubionych zakładek oraz ich kolejność: do wyświetlania ulubionych.',
      'Język, motyw, kategorie teł, kolejki losowania, sortowanie, widoczność elementów sterujących oraz opóźnienie ukrywania: do zapisywania Twoich preferencji.',
      'Istniejąca pamięć podręczna ikon favicon w Chrome: do wyświetlania ikon obecnie pokazywanych zakładek.',
    ],
    excluded:
      'Rozszerzenie nie odczytuje zawartości stron internetowych, haseł, plików cookie ani pełnej historii przeglądania, a także nie rejestruje, które zakładki otwierasz. Nie zawiera kont, reklam, analityki ani elementów śledzących.',
    permissionsHeading: 'Uprawnienia',
    permissions: [
      'Odczytywanie zakładek i nasłuchiwanie zmian. Rozszerzenie nie tworzy, nie edytuje ani nie usuwa zakładek Chrome.',
      'Zapisywanie ulubionych i preferencji w bieżącym profilu przeglądarki.',
      'Odczytywanie lokalnej pamięci podręcznej ikon favicon w Chrome. Rozszerzenie nie przeszukuje masowo stron internetowych ani nie korzysta z usług podmiotów trzecich udostępniających ikony.',
    ],
    storageHeading: 'Przechowywanie, udostępnianie i retencja',
    storage: [
      'Ulubione i preferencje pozostają w lokalnej pamięci rozszerzenia w tym profilu przeglądarki. Rozszerzenie nie synchronizuje ich między urządzeniami. Chrome zarządza swoimi oryginalnymi zakładkami oraz własnymi funkcjami synchronizacji.',
      'Deweloper nie otrzymuje, nie sprzedaje i nie udostępnia tych lokalnych danych ani nie wykorzystuje ich w celach reklamowych. Pozostają one zapisane do czasu, aż zmienisz ustawienia, usuniesz ulubione, wyczyścisz dane rozszerzenia lub odinstalujesz rozszerzenie. Odinstalowanie usuwa dane rozszerzenia, ale nie usuwa zakładek Chrome.',
    ],
    externalHeading: 'Strony internetowe i wsparcie',
    external: [
      'Kliknięcie zakładki lub linku do źródła tła otwiera wybraną przez Ciebie stronę internetową. Obowiązuje jej własna polityka prywatności; Shader Tab nie dołącza Twojej listy ulubionych ani innych zakładek.',
      'Jeśli wyślesz wiadomość e-mail do wsparcia, otrzymamy adres e-mail, wiadomość i załączniki, które przekażesz, wyłącznie w celu obsługi Twojego zgłoszenia, a nie w celach reklamowych. Nie wysyłaj haseł ani innych wrażliwych informacji. Pod tym samym adresem możesz poprosić nas o usunięcie danych osobowych zawartych w wiadomościach do wsparcia, z wyjątkiem sytuacji, gdy ich przechowywanie jest wymagane przez prawo. Poczta e-mail jest obsługiwana przez dostawcę usług poczty elektronicznej.',
    ],
    choicesHeading: 'Twoje możliwości wyboru',
    choices:
      'Możesz usunąć ulubione, zmienić preferencje lub ukryć elementy sterujące zakładkami w Ustawieniach albo wyłączyć lub odinstalować Shader Tab w Chrome. Ukrycie elementów sterujących zmienia tylko ich widoczność i nie kasuje zapisanych ulubionych ani preferencji.',
    updatesHeading: 'Aktualizacje polityki',
    updates:
      'Aktualizacje zmieniają datę wejścia w życie. Istotne zmiany w przetwarzaniu danych zostaną wyjaśnione przed włączeniem odpowiedniej funkcji, a tam, gdzie jest to wymagane, zostanie uzyskana zgoda.',
    contactHeading: 'Kontakt',
    contact: 'Deweloper Shader Tab:',
    compliance:
      'Wykorzystywanie i przekazywanie informacji otrzymanych z interfejsów API Google odbywa się zgodnie z Zasadami dotyczącymi danych użytkowników w Chrome Web Store, w tym z określonymi w nich wymogami dotyczącymi ograniczonego wykorzystania.',
    licenseIntro:
      'Podziękowania dla autorów i współtwórców tych projektów. Ich pełne licencje regulują prawa autorskie oraz warunki korzystania.',
    dependencies: 'Zależności aplikacji',
    notices:
      'Informacje o prawach autorskich i pełne teksty licencji dla zależności zawartych w pakiecie',
    versions: 'Wykaz wersji',
    inventory:
      'Wykaz jest generowany na podstawie modułów uwzględnionych w kompilacji i obejmuje zależności uruchomieniowe, takie jak React, Base UI, dnd-kit oraz Hugeicons.',
    backgrounds: 'Tła i czcionki',
    adaptations:
      'Lokalne adaptacje ThreeUI obejmują cykl życia renderowania, budżety częstotliwości wyświetlania klatek i rozdzielczości oraz interakcje wskaźnika. Shadery płaszczyzn z Shader Gradient zostały przeniesione do czystego WebGL bez three.js.',
  },
  tr: {
    name: 'Türkçe',
    privacy: 'Gizlilik politikası',
    licenses: 'Üçüncü taraf lisansları',
    date: 'Yürürlük tarihi: 21 Eylül 2026',
    description:
      'Yer işaretleriniz, kişisel favorileriniz ve ambiyans cam efektleriyle sakin bir yeni sekme.',
    intro:
      'Shader Tab yer işaretlerini, favorileri ve animasyonlu arka planları tarayıcınızda yerel olarak görüntüler. Uzantı; yer işaretlerini, favorileri veya kullanım kayıtlarını geliştiriciye ya da üçüncü taraf sunucularına yüklemez.',
    dataHeading: 'Kullanılan veriler',
    data: [
      "Chrome tarafından sağlanan Chrome yer işareti başlıkları, URL'leri, klasör yapısı, oluşturulma tarihleri ve son açılma tarihleri: göz atma, arama ve sıralama için.",
      'Seçtiğiniz favori yer işaretlerinin kimlikleri ve sırası: favorileri görüntülemek için.',
      'Dil, tema, arka plan kategorileri, karıştırma kuyrukları, sıralama, kontrol görünürlüğü ve gizleme gecikmesi: tercihlerinizi kaydetmek için.',
      "Chrome'un mevcut favicon önbelleği: o anda gösterilen yer işaretlerinin simgelerini görüntülemek için.",
    ],
    excluded:
      'Uzantı; web sayfası içeriklerini, şifreleri, çerezleri veya tam tarama geçmişini okumaz ve hangi yer işaretlerini açtığınızı kaydetmez. Hesap, reklam, analitik veya izleyici içermez.',
    permissionsHeading: 'İzinler',
    permissions: [
      'Yer işaretlerini okumak ve değişiklikleri dinlemek. Uzantı, Chrome yer işaretlerini oluşturmaz, düzenlemez veya silmez.',
      'Favorileri ve tercihleri mevcut tarayıcı profiline kaydetmek.',
      "Chrome'un yerel favicon önbelleğini okumak. Uzantı, web sitelerini toplu olarak taramaz ve üçüncü taraf simge hizmetleri kullanmaz.",
    ],
    storageHeading: 'Depolama, paylaşım ve saklama',
    storage: [
      'Favoriler ve tercihler, bu tarayıcı profilindeki yerel uzantı depolama alanında kalır. Uzantı bunları cihazlar arasında senkronize etmez. Chrome, orijinal yer işaretlerini ve kendi senkronizasyon özelliklerini yönetir.',
      'Geliştirici bu yerel verileri almaz, satmaz, paylaşmaz veya reklam amacıyla kullanmaz. Bu veriler; siz ayarları değiştirene, favorileri kaldırana, uzantı verilerini temizleyene veya uzantıyı kaldırana kadar kalır. Uzantıyı kaldırmak uzantı verilerini kaldırır ancak Chrome yer işaretlerini silmez.',
    ],
    externalHeading: 'Web siteleri ve destek',
    external: [
      'Bir yer işaretine veya arka plan kaynağı bağlantısına tıkladığınızda seçtiğiniz web sitesi açılır. İlgili sitenin kendi gizlilik politikası geçerlidir; Shader Tab, favoriler listenizi veya diğer yer işaretlerinizi iliştirmez.',
      'Desteğe e-posta gönderirseniz sağladığınız e-posta adresini, mesajı ve ekleri reklam amacıyla değil, yalnızca talebinizi ele almak için alırız. Şifre veya başka hassas bilgiler göndermeyin. Saklamanın yasal olarak zorunlu olduğu durumlar dışında, aynı adresten bizden destek mesajlarındaki kişisel bilgileri silmemizi isteyebilirsiniz. E-postalar bir e-posta hizmet sağlayıcısı tarafından işlenir.',
    ],
    choicesHeading: 'Seçimleriniz',
    choices:
      "Ayarlar'da favorileri kaldırabilir, tercihleri değiştirebilir veya yer işareti kontrollerini gizleyebilir ya da Chrome'da Shader Tab'ı devre dışı bırakabilir veya kaldırabilirsiniz. Kontrolleri gizlemek yalnızca görünürlüklerini değiştirir ve kayıtlı favorileri veya tercihleri silmez.",
    updatesHeading: 'Politika güncellemeleri',
    updates:
      'Güncellemeler yürürlük tarihini değiştirir. Veri işlemeye ilişkin önemli değişiklikler, ilgili özellik etkinleştirilmeden önce açıklanacak ve gerekli olduğu durumlarda onay alınacaktır.',
    contactHeading: 'İletişim',
    contact: 'Shader Tab geliştiricisi:',
    compliance:
      "Google API'lerinden alınan bilgilerin kullanımı ve aktarımı, Sınırlı Kullanım gereksinimleri dahil olmak üzere Chrome Web Mağazası Kullanıcı Verileri Politikası'na uyar.",
    licenseIntro:
      'Bu projelerin yazarlarına ve katkıda bulunanlara teşekkür ederiz. Tam lisansları, telif hakkı ve kullanım koşullarını düzenler.',
    dependencies: 'Uygulama bağımlılıkları',
    notices: 'Paketlenmiş bağımlılıklar için telif hakkı ve tam lisans bildirimleri',
    versions: 'Sürüm envanteri',
    inventory:
      'Envanter, derlemeye dahil edilen modüllerden oluşturulur; React, Base UI, dnd-kit ve Hugeicons gibi çalışma zamanı bağımlılıklarını kapsar.',
    backgrounds: 'Arka planlar ve yazı tipleri',
    adaptations:
      "ThreeUI'ın yerel uyarlamaları; işleme yaşam döngüsünü, kare hızı ile çözünürlük bütçelerini ve işaretçi etkileşimlerini kapsar. Shader Gradient'in düzlem gölgelendiricileri, three.js olmadan yalın WebGL'e taşınmıştır.",
  },
};
