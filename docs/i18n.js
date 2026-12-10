"use strict";
(() => {
const STORAGE_KEY = "kt.web.lang";

const DICT = {
  "zh-CN": {
    _name: "简体中文",
    page_title_studio: "Keytrace Layout Studio — 键盘配列可视化编辑器",
    page_title_presets: "Keytrace 配列预设库 — Preset Library",
    name_ph: "配列名称",
    tpl_pick: "模板...",
    tpl_108: "108 键全尺寸", tpl_104: "104 键全尺寸", tpl_100: "100 键紧凑", tpl_98: "98 键紧凑",
    tpl_87: "87 键 TKL", tpl_84: "84 键紧凑", tpl_75m: "75% 模组示例", tpl_68: "68 键紧凑",
    tpl_61: "61 键迷你", tpl_blank: "空白画布",
    presets_btn: "键盘预设库",
    add_key: "按键", add_mod: "模组 ▾",
    mod_knob: "圆形旋钮", mod_knob_s: "1:1 正圆",
    mod_roller: "滚轮模组", mod_roller_s: "横/竖 & 纹向",
    mod_screen: "装饰小屏", mod_screen_s: "OLED 读数",
    mod_badge: "金属铭牌", mod_badge_s: "文字 / SVG",
    mod_trackball: "轨迹球",
    undo_t: "撤销 (Ctrl+Z)", redo_t: "重做 (Ctrl+Y)", normalize: "归零",
    import_btn: "导入", export_btn: "导出",
    copy_json: "复制 JSON", copy_json_s: "打开 Keytrace 直接粘贴导入",
    download_cfg: "下载配置", download_cfg_s: "保存为 .json 配列文件",
    submit_preset: "投稿配置", submit_preset_s: "自动复制并前往 GitHub 投稿",
    th_auto: "自动", th_light: "浅", th_dark: "深",
    snap_free: "自由", select_all: "全选", fit: "适应",
    kind_key: "按键", kind_knob: "旋钮", kind_roller: "滚轮", kind_trackball: "轨迹球", kind_screen: "小屏", kind_badge: "铭牌",
    key_id_ph: "键位 ID", listen_btn: "录入", listening_btn: "请按键…",
    vks_knob: "音量旋钮", vks_roller: "音量滚轮", vks_single: "单键统计",
    label_ph: "显示文字 / SVG", label_ph_screen: "小屏文字 (留空实时)", label_ph_badge: "铭牌文字 / SVG",
    dir_h: "横向", dir_v: "纵向", tex_lbl: "纹",
    remove_group: "移出组", group_lbl: "组", group_ph: "群组名称",
    enter_group: "编辑组内", group_btn: "编组", ungroup_btn: "解散",
    align_top: "顶对齐", align_left: "左对齐",
    coord_btn: "坐标 ▴", coord_title: "坐标与旋转中心", reset_rot: "角度归零",
    dup_t: "再制副本 (Ctrl+D)", del_t: "删除 (Del)",
    banner_editing: "正在编辑群组", banner_hint: "（新添加元素将自动加入该组）", banner_done: "完成 (Esc)",
    imp_title: "导入配列（Keytrace JSON / KLE JSON）",
    imp_desc: "粘贴来自 Keytrace 或 keyboard-layout-editor.com (Raw data) 的 JSON，也可拖入/选择本地文件。",
    imp_ta_ph: "粘贴 JSON 内容...", imp_file: "选择 .json 文件", imp_cancel: "取消", imp_apply: "导入到画布",
    close: "关闭",
    help_title: "快捷键与导入指引",
    help_canvas: "画布操作",
    help_line1: "空白处拖拽框选多个元素 · Shift+点击 加选/减选",
    help_line2: "Ctrl+G 编组 · Ctrl+Shift+G 解散群组 · 双击/编辑组内 可直接微调单键",
    help_line3: "方向键按吸附步长微调 · 数值框支持滚轮步进 · Ctrl+D 再制副本 · Ctrl+Z 撤销",
    help_import: "导入到 Keytrace 桌面端",
    help_step1: "1. 点击右上角复制按钮（或「导出 → 复制 JSON」）。",
    help_step2: "2. 打开 Keytrace → 右上角配列菜单底部点「+ 导入配列」。",
    help_step3: "3. 按 Ctrl+V 粘贴保存，即自动写入 style/layouts/ 目录。",
    status_keys: "{n} 键", status_sel: " · 已选 {n}",
    multi_sel: "已选 {n} 项", merge_into: "并入 {g}",
    toast_copied: "已复制 JSON！打开 Keytrace「导入配列」直接粘贴即可",
    toast_added: "已添加{name}", toast_grouped: "已创建「{g}」（{n} 项）",
    toast_merged: "已合并到「{g}」（共 {n} 项）", toast_ungrouped: "已解散群组", toast_removed_group: "已移出群组",
    /* presets page */
    pl_sub: "配列预设库", pl_search_ph: "搜索型号、品牌、配列或作者（如 SANWA、Alice、84、Mac）...",
    pl_back_studio: "打开编辑器", pl_submit: "+ 投稿配列到 GitHub",
    pl_copy: "复制 JSON", pl_open_studio: "在编辑器打开", pl_download: "下载",
    pl_keys_unit: "{n} 键", pl_count: "{cur} / {total} 个预设",
    pl_empty: "没有找到匹配的预设，可点击右上角投稿分享你的键盘布局。"
  },
  "zh-TW": {
    _name: "繁體中文",
    page_title_studio: "Keytrace Layout Studio — 鍵盤配列視覺化編輯器",
    page_title_presets: "Keytrace 配列預設庫 — Preset Library",
    name_ph: "配列名稱",
    tpl_pick: "範本...",
    tpl_108: "108 鍵全尺寸", tpl_104: "104 鍵全尺寸", tpl_100: "100 鍵緊湊", tpl_98: "98 鍵緊湊",
    tpl_87: "87 鍵 TKL", tpl_84: "84 鍵緊湊", tpl_75m: "75% 模組範例", tpl_68: "68 鍵緊湊",
    tpl_61: "61 鍵迷你", tpl_blank: "空白畫布",
    presets_btn: "鍵盤預設庫",
    add_key: "按鍵", add_mod: "模組 ▾",
    mod_knob: "圓形旋鈕", mod_knob_s: "1:1 正圓",
    mod_roller: "滾輪模組", mod_roller_s: "橫/直 & 紋向",
    mod_screen: "裝飾小螢幕", mod_screen_s: "OLED 讀數",
    mod_badge: "金屬銘牌", mod_badge_s: "文字 / SVG",
    mod_trackball: "軌跡球",
    undo_t: "復原 (Ctrl+Z)", redo_t: "重做 (Ctrl+Y)", normalize: "歸零",
    import_btn: "匯入", export_btn: "匯出",
    copy_json: "複製 JSON", copy_json_s: "開啟 Keytrace 直接貼上匯入",
    download_cfg: "下載設定", download_cfg_s: "儲存為 .json 配列檔",
    submit_preset: "投稿設定", submit_preset_s: "自動複製並前往 GitHub 投稿",
    th_auto: "自動", th_light: "淺", th_dark: "深",
    snap_free: "自由", select_all: "全選", fit: "適應",
    kind_key: "按鍵", kind_knob: "旋鈕", kind_roller: "滾輪", kind_trackball: "軌跡球", kind_screen: "小螢幕", kind_badge: "銘牌",
    key_id_ph: "鍵位 ID", listen_btn: "錄入", listening_btn: "請按鍵…",
    vks_knob: "音量旋鈕", vks_roller: "音量滾輪", vks_single: "單鍵統計",
    label_ph: "顯示文字 / SVG", label_ph_screen: "小螢幕文字 (留空即時)", label_ph_badge: "銘牌文字 / SVG",
    dir_h: "橫向", dir_v: "縱向", tex_lbl: "紋",
    remove_group: "移出組", group_lbl: "組", group_ph: "群組名稱",
    enter_group: "編輯組內", group_btn: "群組", ungroup_btn: "解散",
    align_top: "頂對齊", align_left: "左對齊",
    coord_btn: "座標 ▴", coord_title: "座標與旋轉中心", reset_rot: "角度歸零",
    dup_t: "再製副本 (Ctrl+D)", del_t: "刪除 (Del)",
    banner_editing: "正在編輯群組", banner_hint: "（新加入元素會自動歸入該組）", banner_done: "完成 (Esc)",
    imp_title: "匯入配列（Keytrace JSON / KLE JSON）",
    imp_desc: "貼上來自 Keytrace 或 keyboard-layout-editor.com (Raw data) 的 JSON，亦可選擇本機檔案。",
    imp_ta_ph: "貼上 JSON 內容...", imp_file: "選擇 .json 檔案", imp_cancel: "取消", imp_apply: "匯入至畫布",
    close: "關閉",
    help_title: "快速鍵與匯入指引",
    help_canvas: "畫布操作",
    help_line1: "空白處拖曳框選多個元素 · Shift+點擊 加選/減選",
    help_line2: "Ctrl+G 建立群組 · Ctrl+Shift+G 解散群組 · 雙擊進入組內微調單鍵",
    help_line3: "方向鍵按吸附步長微調 · 數值框支援滾輪步進 · Ctrl+D 再製 · Ctrl+Z 復原",
    help_import: "匯入至 Keytrace 桌面端",
    help_step1: "1. 點擊右上角複製按鈕（或「匯出 → 複製 JSON」）。",
    help_step2: "2. 開啟 Keytrace → 右上角配列選單底部點「+ 匯入配列」。",
    help_step3: "3. 按 Ctrl+V 貼上儲存，即自動寫入 style/layouts/ 目錄。",
    status_keys: "{n} 鍵", status_sel: " · 已選 {n}",
    multi_sel: "已選 {n} 項", merge_into: "併入 {g}",
    toast_copied: "已複製 JSON！開啟 Keytrace「匯入配列」直接貼上即可",
    toast_added: "已新增{name}", toast_grouped: "已建立「{g}」（{n} 項）",
    toast_merged: "已合併至「{g}」（共 {n} 項）", toast_ungrouped: "已解散群組", toast_removed_group: "已移出群組",
    pl_sub: "配列預設庫", pl_search_ph: "搜尋型號、品牌、配列或作者（如 SANWA、Alice、84、Mac）...",
    pl_back_studio: "開啟編輯器", pl_submit: "+ 投稿配列到 GitHub",
    pl_copy: "複製 JSON", pl_open_studio: "在編輯器開啟", pl_download: "下載",
    pl_keys_unit: "{n} 鍵", pl_count: "{cur} / {total} 個預設",
    pl_empty: "找不到符合的預設，可點擊右上角投稿分享你的鍵盤布局。"
  },
  en: {
    _name: "English",
    page_title_studio: "Keytrace Layout Studio — Visual Keyboard Layout Editor",
    page_title_presets: "Keytrace Preset Library",
    name_ph: "Layout name",
    tpl_pick: "Templates...",
    tpl_108: "108-key Full-size", tpl_104: "104-key ANSI", tpl_100: "100-key Compact", tpl_98: "98-key Compact",
    tpl_87: "87-key TKL", tpl_84: "84-key Compact", tpl_75m: "75% Modular Demo", tpl_68: "68-key Compact",
    tpl_61: "61-key 60%", tpl_blank: "Blank Canvas",
    presets_btn: "Keyboard Presets",
    add_key: "Key", add_mod: "Module ▾",
    mod_knob: "Rotary Knob", mod_knob_s: "1:1 Circle",
    mod_roller: "Scroll Roller", mod_roller_s: "H/V & Texture",
    mod_screen: "OLED Screen", mod_screen_s: "Live Counter",
    mod_badge: "Metal Badge", mod_badge_s: "Text / SVG",
    mod_trackball: "Trackball",
    undo_t: "Undo (Ctrl+Z)", redo_t: "Redo (Ctrl+Y)", normalize: "Align 0,0",
    import_btn: "Import", export_btn: "Export",
    copy_json: "Copy JSON", copy_json_s: "Paste directly into Keytrace",
    download_cfg: "Download JSON", download_cfg_s: "Save as .json layout file",
    submit_preset: "Submit Preset", submit_preset_s: "Copy & open GitHub issue",
    th_auto: "Auto", th_light: "Light", th_dark: "Dark",
    snap_free: "Free", select_all: "Select All", fit: "Fit",
    kind_key: "Key", kind_knob: "Knob", kind_roller: "Roller", kind_trackball: "Trackball", kind_screen: "Screen", kind_badge: "Badge",
    key_id_ph: "Key ID", listen_btn: "Bind", listening_btn: "Press key…",
    vks_knob: "Vol Knob", vks_roller: "Vol Roller", vks_single: "Single VK",
    label_ph: "Label / SVG", label_ph_screen: "Text (blank = live)", label_ph_badge: "Badge text / SVG",
    dir_h: "Horiz", dir_v: "Vert", tex_lbl: "Tex",
    remove_group: "Detach", group_lbl: "Grp", group_ph: "Group name",
    enter_group: "Edit Inside", group_btn: "Group", ungroup_btn: "Ungroup",
    align_top: "Align Top", align_left: "Align Left",
    coord_btn: "Coords ▴", coord_title: "Position & Pivot", reset_rot: "Reset 0°",
    dup_t: "Duplicate (Ctrl+D)", del_t: "Delete (Del)",
    banner_editing: "Editing group", banner_hint: "(new items join this group)", banner_done: "Done (Esc)",
    imp_title: "Import Layout (Keytrace JSON / KLE JSON)",
    imp_desc: "Paste JSON from Keytrace or keyboard-layout-editor.com (Raw data), or pick a local file.",
    imp_ta_ph: "Paste JSON here...", imp_file: "Choose .json File", imp_cancel: "Cancel", imp_apply: "Import to Canvas",
    close: "Close",
    help_title: "Shortcuts & Import Guide",
    help_canvas: "Canvas Controls",
    help_line1: "Drag empty space to marquee-select · Shift+Click to toggle",
    help_line2: "Ctrl+G Group · Ctrl+Shift+G Ungroup · Double-click to edit inside group",
    help_line3: "Arrow keys nudge by snap · Scroll wheel on numbers · Ctrl+D Duplicate · Ctrl+Z Undo",
    help_import: "Import into Keytrace Desktop",
    help_step1: "1. Click Copy JSON in the top-right bar.",
    help_step2: "2. Open Keytrace → Layout menu → '+ Import Layout'.",
    help_step3: "3. Press Ctrl+V and save to style/layouts/.",
    status_keys: "{n} keys", status_sel: " · {n} sel",
    multi_sel: "{n} selected", merge_into: "Add to {g}",
    toast_copied: "JSON copied! Paste it in Keytrace '+ Import Layout'",
    toast_added: "Added {name}", toast_grouped: "Created group '{g}' ({n} items)",
    toast_merged: "Merged into '{g}' ({n} items)", toast_ungrouped: "Group ungrouped", toast_removed_group: "Removed from group",
    pl_sub: "Preset Library", pl_search_ph: "Search model, brand, layout or author (e.g. SANWA, Alice, 84, Mac)...",
    pl_back_studio: "Open Studio", pl_submit: "+ Submit Preset on GitHub",
    pl_copy: "Copy JSON", pl_open_studio: "Open in Studio", pl_download: "Download",
    pl_keys_unit: "{n} keys", pl_count: "{cur} / {total} presets",
    pl_empty: "No matching presets found. Submit your own layout on GitHub!"
  },
  ja: {
    _name: "日本語",
    page_title_studio: "Keytrace Layout Studio — キーボード配列エディター",
    page_title_presets: "Keytrace 配列プリセット集",
    name_ph: "配列名", tpl_pick: "テンプレート...",
    tpl_108: "108キー フルサイズ", tpl_104: "104キー ANSI", tpl_100: "100キー コンパクト", tpl_98: "98キー コンパクト",
    tpl_87: "87キー TKL", tpl_84: "84キー コンパクト", tpl_75m: "75% モジュール例", tpl_68: "68キー", tpl_61: "61キー 60%", tpl_blank: "空白キャンバス",
    presets_btn: "プリセット", add_key: "キー", add_mod: "モジュール ▾",
    mod_knob: "ノブ", mod_knob_s: "1:1 正円", mod_roller: "ローラー", mod_roller_s: "縦横・模様",
    mod_screen: "OLED画面", mod_screen_s: "ライブ表示", mod_badge: "バッジ", mod_badge_s: "文字 / SVG", mod_trackball: "トラックボール",
    undo_t: "元に戻す (Ctrl+Z)", redo_t: "やり直し (Ctrl+Y)", normalize: "原点揃え",
    import_btn: "インポート", export_btn: "エクスポート",
    copy_json: "JSONコピー", copy_json_s: "Keytraceに貼り付けて導入",
    download_cfg: "ダウンロード", download_cfg_s: ".json 配列ファイルを保存",
    submit_preset: "プリセット投稿", submit_preset_s: "コピーしてGitHubへ投稿",
    th_auto: "自動", th_light: "明", th_dark: "暗",
    snap_free: "自由", select_all: "全選択", fit: "全体表示",
    kind_key: "キー", kind_knob: "ノブ", kind_roller: "ローラー", kind_trackball: "トラックボール", kind_screen: "画面", kind_badge: "バッジ",
    key_id_ph: "キー ID", listen_btn: "入力", listening_btn: "キー押下…",
    vks_knob: "音量ノブ", vks_roller: "音量ローラー", vks_single: "単一キー",
    label_ph: "表示文字 / SVG", label_ph_screen: "画面文字 (空=当日数)", label_ph_badge: "バッジ文字 / SVG",
    dir_h: "横", dir_v: "縦", tex_lbl: "柄",
    remove_group: "グループ解除", group_lbl: "組", group_ph: "グループ名",
    enter_group: "グループ内編集", group_btn: "グループ化", ungroup_btn: "解除",
    align_top: "上揃え", align_left: "左揃え",
    coord_btn: "座標 ▴", coord_title: "座標・回転中心", reset_rot: "角度0°",
    dup_t: "複製 (Ctrl+D)", del_t: "削除 (Del)",
    banner_editing: "グループ編集中", banner_hint: "（新規要素はこのグループに追加）", banner_done: "完了 (Esc)",
    imp_title: "配列インポート (Keytrace / KLE JSON)", imp_desc: "Keytrace または KLE の JSON を貼り付けるかファイルを選択してください。",
    imp_ta_ph: "JSON を貼り付け...", imp_file: ".json ファイル選択", imp_cancel: "キャンセル", imp_apply: "読み込む", close: "閉じる",
    help_title: "ショートカット & 導入ガイド", help_canvas: "キャンバス操作",
    help_line1: "ドラッグで範囲選択 · Shift+クリックで追加選択",
    help_line2: "Ctrl+G グループ化 · Ctrl+Shift+G 解除 · ダブルクリックでグループ内編集",
    help_line3: "矢印キーで微調整 · 数値欄ホイール調整 · Ctrl+D 複製 · Ctrl+Z 元に戻す",
    help_import: "Keytrace への導入", help_step1: "1. 右上の JSON コピーを押します。",
    help_step2: "2. Keytrace の配列メニューから「+ 配列インポート」を開きます。", help_step3: "3. Ctrl+V で貼り付けて保存します。",
    status_keys: "{n} キー", status_sel: " · 選択 {n}", multi_sel: "{n} 件選択", merge_into: "{g} へ追加",
    toast_copied: "JSONをコピーしました", toast_added: "{name}を追加しました",
    toast_grouped: "グループ「{g}」を作成 ({n}件)", toast_merged: "「{g}」に統合 ({n}件)", toast_ungrouped: "グループを解除しました", toast_removed_group: "グループから除外しました",
    pl_sub: "プリセットライブラリ", pl_search_ph: "モデル・ブランド・配列・作者で検索...",
    pl_back_studio: "エディターを開く", pl_submit: "+ GitHubに投稿",
    pl_copy: "JSONコピー", pl_open_studio: "エディターで開く", pl_download: "保存",
    pl_keys_unit: "{n} キー", pl_count: "{cur} / {total} 件", pl_empty: "一致するプリセットが見つかりません。"
  },
  ko: {
    _name: "한국어",
    page_title_studio: "Keytrace Layout Studio — 키보드 배열 편집기",
    page_title_presets: "Keytrace 배열 프리셋 라이브러리",
    name_ph: "배열 이름", tpl_pick: "템플릿...",
    tpl_108: "108키 풀배열", tpl_104: "104키 ANSI", tpl_100: "100키", tpl_98: "98키",
    tpl_87: "87키 TKL", tpl_84: "84키", tpl_75m: "75% 모듈 예시", tpl_68: "68키", tpl_61: "61키", tpl_blank: "빈 캔버스",
    presets_btn: "프리셋", add_key: "키", add_mod: "모듈 ▾",
    mod_knob: "노브", mod_knob_s: "1:1 원형", mod_roller: "롤러", mod_roller_s: "가로/세로",
    mod_screen: "OLED 화면", mod_screen_s: "실시간 카운트", mod_badge: "메탈 배지", mod_badge_s: "텍스트 / SVG", mod_trackball: "트랙볼",
    undo_t: "실행 취소 (Ctrl+Z)", redo_t: "다시 실행 (Ctrl+Y)", normalize: "원점 정렬",
    import_btn: "가져오기", export_btn: "내보내기",
    copy_json: "JSON 복사", copy_json_s: "Keytrace에 바로 붙여넣기",
    download_cfg: "JSON 저장", download_cfg_s: ".json 배열 파일 다운로드",
    submit_preset: "프리셋 제보", submit_preset_s: "복사 후 GitHub에 등록",
    th_auto: "자동", th_light: "밝게", th_dark: "어둡게",
    snap_free: "자유", select_all: "전체 선택", fit: "맞춤",
    kind_key: "키", kind_knob: "노브", kind_roller: "롤러", kind_trackball: "트랙볼", kind_screen: "화면", kind_badge: "배지",
    key_id_ph: "키 ID", listen_btn: "입력", listening_btn: "키 입력…",
    vks_knob: "볼륨 노브", vks_roller: "볼륨 롤러", vks_single: "단일 키",
    label_ph: "표시 텍스트 / SVG", label_ph_screen: "화면 텍스트", label_ph_badge: "배지 텍스트 / SVG",
    dir_h: "가로", dir_v: "세로", tex_lbl: "결",
    remove_group: "그룹 제외", group_lbl: "그룹", group_ph: "그룹 이름",
    enter_group: "그룹 내부 편집", group_btn: "그룹화", ungroup_btn: "해제",
    align_top: "위 정렬", align_left: "왼쪽 정렬",
    coord_btn: "좌표 ▴", coord_title: "좌표 및 회전 중심", reset_rot: "각도 0°",
    dup_t: "복제 (Ctrl+D)", del_t: "삭제 (Del)",
    banner_editing: "그룹 편집 중", banner_hint: "(새 요소는 이 그룹에 추가됨)", banner_done: "완료 (Esc)",
    imp_title: "배열 가져오기 (Keytrace / KLE JSON)", imp_desc: "JSON을 붙여넣거나 로컬 .json 파일을 선택하세요.",
    imp_ta_ph: "JSON 붙여넣기...", imp_file: ".json 파일 선택", imp_cancel: "취소", imp_apply: "가져오기", close: "닫기",
    help_title: "단축키 및 가져오기 안내", help_canvas: "캔버스 조작",
    help_line1: "드래그로 다중 선택 · Shift+클릭 추가 선택",
    help_line2: "Ctrl+G 그룹화 · Ctrl+Shift+G 해제 · 더블클릭으로 그룹 내부 편집",
    help_line3: "방향키 미세 이동 · 숫자칸 휠 조절 · Ctrl+D 복제 · Ctrl+Z 실행 취소",
    help_import: "Keytrace에 적용하기", help_step1: "1. 우측 상단 JSON 복사를 클릭합니다.",
    help_step2: "2. Keytrace 배열 메뉴에서 '+ 배열 가져오기'를 선택합니다.", help_step3: "3. Ctrl+V로 붙여넣고 저장합니다.",
    status_keys: "{n} 키", status_sel: " · 선택 {n}", multi_sel: "{n}개 선택", merge_into: "{g}에 병합",
    toast_copied: "JSON 복사 완료!", toast_added: "{name} 추가됨",
    toast_grouped: "그룹 '{g}' 생성 ({n}개)", toast_merged: "'{g}'에 병합 ({n}개)", toast_ungrouped: "그룹 해제됨", toast_removed_group: "그룹에서 제외됨",
    pl_sub: "프리셋 라이브러리", pl_search_ph: "모델, 브랜드, 배열, 작성자 검색...",
    pl_back_studio: "편집기 열기", pl_submit: "+ GitHub에 공유",
    pl_copy: "JSON 복사", pl_open_studio: "편집기에서 열기", pl_download: "다운로드",
    pl_keys_unit: "{n} 키", pl_count: "{cur} / {total} 프리셋", pl_empty: "일치하는 프리셋이 없습니다."
  },
  de: {
    _name: "Deutsch",
    page_title_studio: "Keytrace Layout Studio — Tastaturlayout-Editor",
    page_title_presets: "Keytrace Layout-Bibliothek",
    name_ph: "Layout-Name", tpl_pick: "Vorlagen...",
    tpl_108: "108 Tasten", tpl_104: "104 ANSI", tpl_100: "100 Kompakt", tpl_98: "98 Kompakt",
    tpl_87: "87 TKL", tpl_84: "84 Kompakt", tpl_75m: "75% Modular-Demo", tpl_68: "68 Kompakt", tpl_61: "61 (60%)", tpl_blank: "Leere Fläche",
    presets_btn: "Vorlagen", add_key: "Taste", add_mod: "Modul ▾",
    mod_knob: "Drehregler", mod_knob_s: "1:1 Kreis", mod_roller: "Scrollrad", mod_roller_s: "H/V & Muster",
    mod_screen: "OLED-Display", mod_screen_s: "Live-Zähler", mod_badge: "Plakette", mod_badge_s: "Text / SVG", mod_trackball: "Trackball",
    undo_t: "Rückgängig (Ctrl+Z)", redo_t: "Wiederholen (Ctrl+Y)", normalize: "0,0",
    import_btn: "Import", export_btn: "Export",
    copy_json: "JSON kopieren", copy_json_s: "Direkt in Keytrace einfügen",
    download_cfg: "JSON laden", download_cfg_s: "Als .json speichern",
    submit_preset: "Einreichen", submit_preset_s: "Kopieren & GitHub öffnen",
    th_auto: "Auto", th_light: "Hell", th_dark: "Dunkel",
    snap_free: "Frei", select_all: "Alle", fit: "Anpassen",
    kind_key: "Taste", kind_knob: "Regler", kind_roller: "Rolle", kind_trackball: "Trackball", kind_screen: "Display", kind_badge: "Plakette",
    key_id_ph: "Tasten-ID", listen_btn: "Taste", listening_btn: "Drücken…",
    vks_knob: "Lautstärke-Regler", vks_roller: "Lautstärke-Rolle", vks_single: "Einzeltaste",
    label_ph: "Text / SVG", label_ph_screen: "Text (leer = live)", label_ph_badge: "Plakettentext / SVG",
    dir_h: "Horiz", dir_v: "Vert", tex_lbl: "Tex",
    remove_group: "Lösen", group_lbl: "Grp", group_ph: "Gruppenname",
    enter_group: "Gruppe bearbeiten", group_btn: "Gruppieren", ungroup_btn: "Auflösen",
    align_top: "Oben", align_left: "Links",
    coord_btn: "Pos ▴", coord_title: "Position & Drehpunkt", reset_rot: "0°",
    dup_t: "Duplizieren (Ctrl+D)", del_t: "Löschen (Del)",
    banner_editing: "Bearbeite Gruppe", banner_hint: "(neue Elemente treten bei)", banner_done: "Fertig (Esc)",
    imp_title: "Layout importieren (Keytrace / KLE JSON)", imp_desc: "JSON einfügen oder lokale .json-Datei wählen.",
    imp_ta_ph: "JSON hier einfügen...", imp_file: ".json wählen", imp_cancel: "Abbrechen", imp_apply: "Importieren", close: "Schließen",
    help_title: "Tastenkürzel & Import", help_canvas: "Steuerung",
    help_line1: "Ziehen für Mehrfachauswahl · Shift+Klick zum Hinzufügen",
    help_line2: "Ctrl+G Gruppieren · Ctrl+Shift+G Auflösen · Doppelklick für Einzelbearbeitung",
    help_line3: "Pfeiltasten zum Verschieben · Mausrad auf Zahlen · Ctrl+D Duplizieren · Ctrl+Z Rückgängig",
    help_import: "In Keytrace importieren", help_step1: "1. Oben rechts JSON kopieren.",
    help_step2: "2. Keytrace → Layout-Menü → '+ Layout importieren'.", help_step3: "3. Mit Ctrl+V einfügen und speichern.",
    status_keys: "{n} Tasten", status_sel: " · {n} gew.", multi_sel: "{n} gewählt", merge_into: "In {g}",
    toast_copied: "JSON kopiert!", toast_added: "{name} hinzugefügt",
    toast_grouped: "Gruppe '{g}' erstellt ({n})", toast_merged: "In '{g}' zusammengeführt ({n})", toast_ungrouped: "Gruppe aufgelöst", toast_removed_group: "Aus Gruppe entfernt",
    pl_sub: "Vorlagen-Bibliothek", pl_search_ph: "Modell, Marke, Layout oder Autor suchen...",
    pl_back_studio: "Studio öffnen", pl_submit: "+ Auf GitHub einreichen",
    pl_copy: "JSON kopieren", pl_open_studio: "Im Studio öffnen", pl_download: "Laden",
    pl_keys_unit: "{n} Tasten", pl_count: "{cur} / {total} Vorlagen", pl_empty: "Keine passenden Vorlagen gefunden."
  },
  fr: {
    _name: "Français",
    page_title_studio: "Keytrace Layout Studio — Éditeur de disposition clavier",
    page_title_presets: "Keytrace Bibliothèque de dispositions",
    name_ph: "Nom du layout", tpl_pick: "Modèles...",
    tpl_108: "108 touches", tpl_104: "104 ANSI", tpl_100: "100 Compact", tpl_98: "98 Compact",
    tpl_87: "87 TKL", tpl_84: "84 Compact", tpl_75m: "75% Modulaire", tpl_68: "68 Compact", tpl_61: "61 (60%)", tpl_blank: "Toile vierge",
    presets_btn: "Modèles", add_key: "Touche", add_mod: "Module ▾",
    mod_knob: "Molette ronde", mod_knob_s: "Cercle 1:1", mod_roller: "Rouleau", mod_roller_s: "H/V & Texture",
    mod_screen: "Écran OLED", mod_screen_s: "Compteur live", mod_badge: "Badge", mod_badge_s: "Texte / SVG", mod_trackball: "Trackball",
    undo_t: "Annuler (Ctrl+Z)", redo_t: "Rétablir (Ctrl+Y)", normalize: "0,0",
    import_btn: "Importer", export_btn: "Exporter",
    copy_json: "Copier JSON", copy_json_s: "Coller dans Keytrace",
    download_cfg: "Télécharger", download_cfg_s: "Enregistrer en .json",
    submit_preset: "Proposer", submit_preset_s: "Copier & ouvrir GitHub",
    th_auto: "Auto", th_light: "Clair", th_dark: "Sombre",
    snap_free: "Libre", select_all: "Tout", fit: "Ajuster",
    kind_key: "Touche", kind_knob: "Molette", kind_roller: "Rouleau", kind_trackball: "Trackball", kind_screen: "Écran", kind_badge: "Badge",
    key_id_ph: "ID touche", listen_btn: "Capturer", listening_btn: "Touche…",
    vks_knob: "Molette Vol", vks_roller: "Rouleau Vol", vks_single: "Touche seule",
    label_ph: "Libellé / SVG", label_ph_screen: "Texte (vide = live)", label_ph_badge: "Texte badge / SVG",
    dir_h: "Horiz", dir_v: "Vert", tex_lbl: "Tex",
    remove_group: "Retirer", group_lbl: "Grp", group_ph: "Nom du groupe",
    enter_group: "Éditer le groupe", group_btn: "Grouper", ungroup_btn: "Dissocier",
    align_top: "Haut", align_left: "Gauche",
    coord_btn: "Coords ▴", coord_title: "Position & Pivot", reset_rot: "0°",
    dup_t: "Dupliquer (Ctrl+D)", del_t: "Supprimer (Del)",
    banner_editing: "Édition du groupe", banner_hint: "(les ajouts rejoignent le groupe)", banner_done: "Terminer (Esc)",
    imp_title: "Importer un layout (Keytrace / KLE JSON)", imp_desc: "Collez le JSON ou choisissez un fichier .json local.",
    imp_ta_ph: "Coller le JSON ici...", imp_file: "Choisir .json", imp_cancel: "Annuler", imp_apply: "Importer", close: "Fermer",
    help_title: "Raccourcis & Import", help_canvas: "Contrôles",
    help_line1: "Glisser pour sélectionner · Shift+Clic pour ajouter",
    help_line2: "Ctrl+G Grouper · Ctrl+Shift+G Dissocier · Double-clic pour éditer dans le groupe",
    help_line3: "Flèches pour décaler · Molette sur les nombres · Ctrl+D Dupliquer · Ctrl+Z Annuler",
    help_import: "Importer dans Keytrace", help_step1: "1. Cliquez sur Copier JSON en haut à droite.",
    help_step2: "2. Keytrace → menu disposition → '+ Importer'.", help_step3: "3. Collez (Ctrl+V) et enregistrez.",
    status_keys: "{n} touches", status_sel: " · {n} sél.", multi_sel: "{n} sél.", merge_into: "Joindre {g}",
    toast_copied: "JSON copié !", toast_added: "{name} ajouté",
    toast_grouped: "Groupe '{g}' créé ({n})", toast_merged: "Fusionné dans '{g}' ({n})", toast_ungrouped: "Groupe dissocié", toast_removed_group: "Retiré du groupe",
    pl_sub: "Bibliothèque de modèles", pl_search_ph: "Rechercher modèle, marque, layout ou auteur...",
    pl_back_studio: "Ouvrir Studio", pl_submit: "+ Soumettre sur GitHub",
    pl_copy: "Copier JSON", pl_open_studio: "Ouvrir dans Studio", pl_download: "Télécharger",
    pl_keys_unit: "{n} touches", pl_count: "{cur} / {total} modèles", pl_empty: "Aucun modèle trouvé."
  },
  es: {
    _name: "Español",
    page_title_studio: "Keytrace Layout Studio — Editor visual de teclados",
    page_title_presets: "Keytrace Biblioteca de diseños",
    name_ph: "Nombre", tpl_pick: "Plantillas...",
    tpl_108: "108 teclas", tpl_104: "104 ANSI", tpl_100: "100 Compacto", tpl_98: "98 Compacto",
    tpl_87: "87 TKL", tpl_84: "84 Compacto", tpl_75m: "75% Modular", tpl_68: "68 Compacto", tpl_61: "61 (60%)", tpl_blank: "Lienzo vacío",
    presets_btn: "Plantillas", add_key: "Tecla", add_mod: "Módulo ▾",
    mod_knob: "Perilla", mod_knob_s: "Círculo 1:1", mod_roller: "Rodillo", mod_roller_s: "H/V y textura",
    mod_screen: "Pantalla OLED", mod_screen_s: "Contador vivo", mod_badge: "Placa", mod_badge_s: "Texto / SVG", mod_trackball: "Trackball",
    undo_t: "Deshacer (Ctrl+Z)", redo_t: "Rehacer (Ctrl+Y)", normalize: "0,0",
    import_btn: "Importar", export_btn: "Exportar",
    copy_json: "Copiar JSON", copy_json_s: "Pegar directo en Keytrace",
    download_cfg: "Descargar JSON", download_cfg_s: "Guardar como .json",
    submit_preset: "Enviar", submit_preset_s: "Copiar y abrir GitHub",
    th_auto: "Auto", th_light: "Claro", th_dark: "Oscuro",
    snap_free: "Libre", select_all: "Todo", fit: "Ajustar",
    kind_key: "Tecla", kind_knob: "Perilla", kind_roller: "Rodillo", kind_trackball: "Trackball", kind_screen: "Pantalla", kind_badge: "Placa",
    key_id_ph: "ID tecla", listen_btn: "Capturar", listening_btn: "Pulsa…",
    vks_knob: "Perilla Vol", vks_roller: "Rodillo Vol", vks_single: "Tecla única",
    label_ph: "Texto / SVG", label_ph_screen: "Texto (vacío = vivo)", label_ph_badge: "Texto placa / SVG",
    dir_h: "Horiz", dir_v: "Vert", tex_lbl: "Tex",
    remove_group: "Sacar", group_lbl: "Grp", group_ph: "Nombre grupo",
    enter_group: "Editar grupo", group_btn: "Agrupar", ungroup_btn: "Desagrupar",
    align_top: "Arriba", align_left: "Izquierda",
    coord_btn: "Coords ▴", coord_title: "Posición y pivote", reset_rot: "0°",
    dup_t: "Duplicar (Ctrl+D)", del_t: "Eliminar (Del)",
    banner_editing: "Editando grupo", banner_hint: "(nuevos ítems se unen)", banner_done: "Listo (Esc)",
    imp_title: "Importar diseño (Keytrace / KLE JSON)", imp_desc: "Pega JSON o selecciona un archivo .json local.",
    imp_ta_ph: "Pega el JSON aquí...", imp_file: "Elegir .json", imp_cancel: "Cancelar", imp_apply: "Importar", close: "Cerrar",
    help_title: "Atajos y guía de importación", help_canvas: "Controles",
    help_line1: "Arrastra para seleccionar · Shift+Clic para añadir",
    help_line2: "Ctrl+G Agrupar · Ctrl+Shift+G Desagrupar · Doble clic para editar dentro",
    help_line3: "Flechas mueven · Rueda en números · Ctrl+D Duplicar · Ctrl+Z Deshacer",
    help_import: "Importar en Keytrace", help_step1: "1. Haz clic en Copiar JSON arriba a la derecha.",
    help_step2: "2. Keytrace → menú diseño → '+ Importar'.", help_step3: "3. Pega (Ctrl+V) y guarda.",
    status_keys: "{n} teclas", status_sel: " · {n} sel.", multi_sel: "{n} sel.", merge_into: "Unir a {g}",
    toast_copied: "¡JSON copiado!", toast_added: "{name} añadido",
    toast_grouped: "Grupo '{g}' creado ({n})", toast_merged: "Unido a '{g}' ({n})", toast_ungrouped: "Grupo desagrupado", toast_removed_group: "Quitado del grupo",
    pl_sub: "Biblioteca de diseños", pl_search_ph: "Buscar modelo, marca, diseño o autor...",
    pl_back_studio: "Abrir Studio", pl_submit: "+ Enviar a GitHub",
    pl_copy: "Copiar JSON", pl_open_studio: "Abrir en Studio", pl_download: "Descargar",
    pl_keys_unit: "{n} teclas", pl_count: "{cur} / {total} diseños", pl_empty: "No se encontraron diseños."
  }
};

function detectSystemLang() {
  const nav = (navigator.language || "en").toLowerCase();
  if (nav.startsWith("zh-tw") || nav.startsWith("zh-hk") || nav.startsWith("zh-mo")) return "zh-TW";
  if (nav.startsWith("zh")) return "zh-CN";
  const base = nav.split("-")[0];
  if (DICT[base]) return base;
  return "en";
}

function loadLangPref() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "auto" || (saved && DICT[saved])) return saved;
  } catch {}
  return "auto";
}

let langPref = loadLangPref();
let currentLang = langPref === "auto" ? detectSystemLang() : langPref;

function t(key, vars) {
  const pack = DICT[currentLang] || DICT["zh-CN"];
  let str = (key in pack ? pack[key] : DICT["zh-CN"][key]) || key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

function applyDomI18n() {
  document.documentElement.lang = currentLang;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => {
    el.placeholder = t(el.dataset.i18nPh);
  });
  document.querySelectorAll("[data-i18n-title]").forEach(el => {
    el.title = t(el.dataset.i18nTitle);
  });
  document.querySelectorAll("[data-i18n-tip]").forEach(el => {
    el.dataset.tip = t(el.dataset.i18nTip);
  });
  const titleKey = document.body.dataset.titleI18n;
  if (titleKey) document.title = t(titleKey);
  const sel = document.getElementById("langSel");
  if (sel && sel.value !== langPref) sel.value = langPref;
  const menu = document.getElementById("langMenu");
  if (menu) {
    const autoLbl = menu.querySelector('button[data-lang="auto"] span:first-child');
    if (autoLbl) autoLbl.textContent = t("th_auto");
    menu.querySelectorAll("button[data-lang]").forEach(b => {
      b.classList.toggle("on", b.dataset.lang === langPref);
    });
  }
  const btn = document.getElementById("langBtn");
  if (btn) {
    const resolvedName = (DICT[currentLang] && DICT[currentLang]._name) || currentLang;
    btn.title = langPref === "auto" ? `${t("th_auto")} (${resolvedName})` : resolvedName;
  }
}

function setLang(code) {
  if (code !== "auto" && !DICT[code]) return;
  langPref = code;
  currentLang = code === "auto" ? detectSystemLang() : code;
  try { localStorage.setItem(STORAGE_KEY, code); } catch {}
  applyDomI18n();
  window.dispatchEvent(new CustomEvent("kt-lang-change", { detail: currentLang }));
}

function initLangSelector(selId = "langSel") {
  const sel = document.getElementById(selId);
  if (sel) {
    sel.innerHTML = `<option value="auto">${t("th_auto")}</option>` + Object.entries(DICT)
      .map(([code, p]) => `<option value="${code}">${p._name}</option>`)
      .join("");
    sel.value = langPref;
    sel.onchange = e => setLang(e.target.value);
  }
  const wrap = document.getElementById("langWrap");
  const btn = document.getElementById("langBtn");
  const menu = document.getElementById("langMenu");
  if (wrap && btn && menu && !wrap.dataset.bound) {
    wrap.dataset.bound = "1";
    menu.innerHTML =
      `<button type="button" class="lang-item${langPref === "auto" ? " on" : ""}" data-lang="auto"><span>${t("th_auto")}</span><span class="lang-chk">✓</span></button>` +
      `<div style="height:1px;background:var(--border);margin:4px 4px"></div>` +
      Object.entries(DICT)
        .map(([code, p]) => `<button type="button" class="lang-item${code === langPref ? " on" : ""}" data-lang="${code}"><span>${p._name}</span><span class="lang-chk">✓</span></button>`)
        .join("");
    btn.onclick = e => {
      e.stopPropagation();
      wrap.classList.toggle("open");
    };
    menu.onclick = e => {
      const b = e.target.closest("button[data-lang]");
      if (!b) return;
      wrap.classList.remove("open");
      setLang(b.dataset.lang);
    };
    document.addEventListener("mousedown", e => {
      if (wrap.classList.contains("open") && !wrap.contains(e.target)) {
        wrap.classList.remove("open");
      }
    });
  }
  applyDomI18n();
}

window.KT_WEB_I18N = { t, setLang, getLang: () => currentLang, initLangSelector, applyDomI18n };
})();
