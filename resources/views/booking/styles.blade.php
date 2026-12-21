<style>
    /* Same layout and company branding as the public booking form, without the dashboard bundle. */
    {!! file_get_contents(resource_path('css/booking.css')) !!}
    * { box-sizing:border-box; }
    body, h1, h2, p, dl, dd, fieldset, form { margin:0; }
    body { -webkit-font-smoothing:antialiased; overflow-wrap:anywhere; }
    form, fieldset, button { min-width:0; }
    input, button { font:inherit; }
    button, fieldset { border:0; padding:0; background:none; color:inherit; }
    a { color:inherit; text-decoration:none; }
    svg { display:block; flex:none; }
    summary { cursor:pointer; list-style:none; }
    summary::-webkit-details-marker { display:none; }
    :focus-visible { outline:3px solid var(--ink); outline-offset:3px; }
    [hidden] { display:none!important; }
    .bk .bk-faq details { white-space:normal; }
    .bk .bk-faq p { margin-bottom:0; }
    .bk .bk-wrap, .bk .bk-faq { max-width:1020px; }
    .bk .bk-wrap { width:100%; }
    .bk .bk-faq { width:calc(100% - 48px); }
    .bk .bk-frame { grid-template-columns:33% minmax(0,1fr); min-height:0; }
    .bk .bk-frame section { padding:34px 42px 25px; }
    .bk section h1 { margin:0; font-size:29px; line-height:1.2; letter-spacing:-.9px; }
    .bk-hint { margin:6px 0 20px; font-size:15px; color:#536970; }
    .bk form { display:block; }
    .bk .bk-frame .readonly { justify-content:center; align-items:flex-start; padding-block:42px; }
    .readonly .bk-icon { margin-bottom:18px; }
    .readonly .bk-hint { max-width:46ch; line-height:1.65; }
    .notice { margin-bottom:16px; border-radius:12px; padding:12px 15px; font-size:14px; background:#e4f6ed; color:#145c44; }
    .problem { background:#fff1df; color:#7e4109; }

    /* Original booking */
    .current { margin:36px 30px 0; }
    .state { display:inline-flex; gap:7px; align-items:center; padding:5px 11px; font-size:13px;
        font-weight:600; color:white; background:#ffffff19; border:1px solid #ffffff36; border-radius:50px; }
    .state svg { color:#b9f4dc; }
    .current-day { font-size:18px; margin:23px 0 4px; font-weight:550; }
    .current-time { font-size:clamp(28px,3vw,37px); font-weight:650; line-height:1.2; letter-spacing:-1.3px; }
    .duration { font-size:14px; margin-top:5px; color:#c6e2de; }
    .facts { margin:24px 30px 12px; padding-top:22px; border-top:1px solid #ffffff38; display:grid; gap:17px; }
    .facts div { position:relative; padding-left:32px; min-width:0; }
    .facts dt { font-size:13px; color:#c6e2de; }
    .facts svg { position:absolute; top:2px; left:0; color:#ace4d8; }
    .facts dd { font-weight:600; font-size:16px; margin-top:1px; }
    .bk .facts small { font-weight:400; margin-top:1px; }
    .bk.bk-custom :is(.state svg, .duration, .facts dt, .facts svg) { color:white; }
    .bk .bk-art { display:block; max-width:100%; }

    /* Date and time selector */
    .week-nav, .range, .week-nav > button, .times-title, .move-footer, .move-footer output,
    .deadline, .cancel summary, .cancel label, .primary, .bk .jump { display:flex; align-items:center; gap:8px; }
    .week-nav, .times-title, .move-footer { justify-content:space-between; }
    .week-nav > button { border-radius:10px; height:36px; width:36px; flex:none; justify-content:center; }
    .week-nav > button:hover:enabled { filter:brightness(.95); }
    .week-nav > button:disabled { opacity:.4; }
    .bk .jump { position:relative; flex-wrap:wrap; justify-content:center; gap:4px; }
    .bk .jump input { width:auto; min-width:0; max-width:100%; height:36px; margin:0; }
    .bk .jump.enhanced input { width:1px; height:1px; padding:0; opacity:0; pointer-events:none; position:absolute; bottom:0; }
    .jump.enhanced .jump-submit { display:none; }
    .range, .jump-submit { font-size:15px; font-weight:600; min-height:36px; }
    .range svg, .range:hover, .jump-submit { color:var(--ink); }
    .bk .days { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:7px; margin-top:12px; }
    .bk .days button { padding:8px 0; font-size:13px; font-weight:500; text-transform:capitalize; }
    .days strong { display:block; font-size:19px; line-height:1.3; font-weight:600; }
    .bk .days button:disabled { cursor:default; opacity:.46; }
    .times-title { margin:21px 0 10px; }
    .times-title h2 { font-size:16px; letter-spacing:-.25px; }
    .times-title span { font-size:13px; color:#61747c; }
    .bk .bk-times { max-height:190px; padding:2px 6px 2px 2px; margin-inline:-2px; gap:8px;
        scrollbar-color:#c3d6d3 transparent; scrollbar-width:thin; }
    .bk-times label { position:relative; cursor:pointer; }
    .bk .bk-times input { position:absolute; inset:0; opacity:0; width:100%; height:100%; margin:0; cursor:pointer; }
    .bk-times span { display:grid; place-items:center; min-height:40px; font-size:15px; font-weight:550;
        border:1px solid #dce5e6; border-radius:10px; color:#18434b; font-variant-numeric:tabular-nums; }
    .bk-times input:hover + span { border-color:var(--ink); background:color-mix(in srgb,var(--brand) 6%,white); }
    .bk-times input:checked + span { color:white; background:var(--ink); border-color:var(--ink); }
    .bk-times input:focus-visible + span { outline:2px solid var(--ink); }
    .move-footer { margin-top:20px; flex-wrap:wrap; gap:12px; }
    .move-footer output { font-size:14px; color:#536970; }
    .move-footer output svg, .move-footer:has(button:enabled) output { color:var(--ink); font-weight:600; }
    .primary { justify-content:center; padding:11px 18px; min-height:45px; font-size:15px; gap:12px;
        border-radius:11px; background:var(--ink); color:white; font-weight:600; }
    .primary:disabled { opacity:.54; }
    .primary:not(:disabled):hover { filter:brightness(.92); }
    .full-day { margin:20px 0; padding:30px 18px; background:#f3f7f6; border-radius:14px;
        display:grid; justify-items:center; gap:7px; text-align:center; }
    .full-day svg { color:var(--ink); margin-bottom:5px; }
    .full-day span { font-size:14px; color:#52666b; }

    /* Cancellation stays separate from the rescheduling form. */
    .manage-bottom { display:flex; align-items:center; flex-wrap:wrap; justify-content:space-between;
        gap:8px; width:100%; padding-top:14px; border-top:1px solid #e1ebe9; margin-top:22px; }
    .deadline { font-size:13px; color:#536970; }
    .deadline strong { font-weight:600; white-space:nowrap; }
    .cancel { color:#a32b34; font-size:14px; }
    .cancel summary { font-weight:600; padding:6px 0; }
    .cancel summary:hover { text-decoration:underline; }
    .cancel[open] { width:100%; }
    .bk .cancel form { color:#47272c; background:#fff6f5; padding:16px; border-radius:12px; margin-top:6px; }
    .cancel label { margin:13px 0; cursor:pointer; align-items:flex-start; }
    .bk .cancel input[type=checkbox] { width:18px; height:18px; margin:1px 0; flex:none; accent-color:#a32b34; }
    .cancel .primary { background:#a32b34; }

    @media (max-width:980px) {
        .bk .bk-frame section { padding:28px 24px 22px; }
        .current, .facts { margin-inline:24px; }
        .move-footer { gap:8px; }
        .primary { padding-inline:12px; font-size:14px; }
    }
    @media (max-width:800px) {
        .bk .bk-wrap, .bk .bk-faq { max-width:600px; }
        .current, .facts { margin:0; }
        .current-day { font-size:16px; margin:12px 0 2px; }
        .current-time { font-size:27px; }
        .duration { font-size:13px; margin-top:2px; }
        .facts { grid-template-columns:1fr 1fr; gap:12px; margin-top:14px; padding-top:14px; }
        .facts div { padding-left:23px; }
        .facts div:last-child { grid-column:1 / -1; max-width:75%; }
        .facts svg { width:16px; height:16px; }
        .facts dt { font-size:12px; }
        .facts dd { font-size:14px; margin-top:0; }
        .bk .bk-art { width:34%; }
        .bk section h1 { font-size:24px; }
        .bk .bk-frame section, .bk .bk-frame .readonly { padding:23px 18px; }
        .bk-hint { font-size:14px; margin-bottom:14px; }
        .bk .days { gap:4px; margin-top:9px; }
        .bk .days button { font-size:12px; padding:7px 0; }
        .days strong { font-size:17px; }
        .range { font-size:14px; gap:5px; }
        .bk .bk-times { max-height:198px; }
        .bk-times span { min-height:42px; }
        .times-title { margin:17px 0 8px; }
        .manage-bottom { margin-top:18px; }
    }
    @media (max-width:540px) {
        .bk .bk-bar nav { flex:none; }
        .bk .bk-bar nav a { padding:9px; }
        .bk .bk-identity img { max-width:58px; height:36px; }
        .move-footer, .manage-bottom { flex-direction:column; align-items:stretch; gap:11px; }
        .move-footer { margin-top:15px; }
        .move-footer output, .cancel summary, .deadline { justify-content:center; }
        .primary { width:100%; }
        .cancel summary { padding:10px 0; }
        .bk .bk-faq h2 { font-size:23px; }
    }
    @media (max-width:370px) {
        .bk .bk-frame section { padding-inline:13px; }
        .range svg:first-child { display:none; }
        .bk .days { gap:3px; }
        .bk .days button { font-size:11px; }
        .week-nav { gap:3px; }
        .range { font-size:13px; }
    }
</style>
