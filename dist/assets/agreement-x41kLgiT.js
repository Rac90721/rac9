import{d as B,u as A,a as L,x as N,o as n,c as s,h as d,e as r,t as c,f as u,w,L as C,l as a,k as b}from"./index-CbTE7BCG.js";import{N as R}from"./index-gJrBG6fn.js";import{u as V}from"./useRequest-DIqIhmut.js";import{g as q}from"./support-BB6DI2kM.js";import{_ as T}from"./_plugin-vue_export-helper-DlAUqK2U.js";import"./use-placeholder-vSa4fNhj.js";const D={class:"agreement-page"},E={class:"agreement-page__body"},F={class:"agreement-page__title"},I={class:"agreement-page__date"},K={key:0,class:"agreement-page__loading"},S={key:1,class:"agreement-page__content"},j=B({__name:"index",setup(z){const p=A(),m=L(),o=a(()=>p.query.type==="privacy"?"privacy":"user"),i={user:{title:"用户协议",content:`欢迎使用校园外卖。本用户协议为占位文本，正式条款内容待产品与法务确认后接入。

1. 服务说明：本平台为校内食堂档口外卖服务，支持配送到宿舍/教学楼交付点。
2. 用户权益：我们承诺保护你的个人信息，仅用于订单履约与售后处理。
3. 订单规则：下单支付后请留意配送时段；取消与售后规则以订单页面展示为准。
4. 联系方式：如有疑问，请通过订单售后入口联系平台客服。`},privacy:{title:"隐私政策",content:`欢迎使用校园外卖。本隐私政策为占位文本，正式条款内容待产品与法务确认后接入。

1. 信息收集：我们仅收集完成订单履约所必需的信息（手机号、交付点、支付凭证）。
2. 信息使用：你的信息仅用于订单履约、售后处理与平台安全风控。
3. 信息共享：未经你授权，我们不会向第三方提供你的个人信息。
4. 联系方式：如有隐私相关问题，请通过订单售后入口联系平台客服。`}},{data:t,loading:v,run:g}=V(q,{manual:!0}),l=a(()=>{var e;return((e=t.value)==null?void 0:e.title)??i[o.value].title}),f=a(()=>{var e;return((e=t.value)==null?void 0:e.content)??i[o.value].content}),y=a(()=>{var e;return((e=t.value)==null?void 0:e.updatedAt)??"2026-12-09"});N(o,e=>{g(e,{silent:!0})},{immediate:!0});function h(){m.back()}return(e,_)=>{const x=R,k=C;return n(),s("div",D,[d(x,{title:l.value,"left-arrow":"",fixed:"",placeholder:"",onClickLeft:h},null,8,["title"]),r("div",E,[r("h1",F,c(l.value),1),r("p",I,"更新日期："+c(y.value),1),u(v)&&!u(t)?(n(),s("div",K,[d(k,{color:"var(--app-color-primary)"},{default:w(()=>[..._[0]||(_[0]=[b("协议加载中…",-1)])]),_:1})])):(n(),s("div",S,c(f.value),1))])])}}}),Q=T(j,[["__scopeId","data-v-6a762eff"]]);export{Q as default};
