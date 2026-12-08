export const apps=[
{id:'assistant',name:'Niro Assistant',caption:'A little help with your next step',category:'Everyday',icon:'assistant',color:'violet',keywords:'ai chat help agent'},
{id:'notes',name:'Notes',caption:'Catch an idea before it disappears',category:'Everyday',icon:'notes',color:'amber',keywords:'write notepad memo text'},
{id:'tasks',name:'Tasks',caption:'Small steps, a clearer day',category:'Everyday',icon:'tasks',color:'mint',keywords:'todo checklist list plan'},
{id:'focus',name:'Focus',caption:'Make space for one thing at a time',category:'Everyday',icon:'focus',color:'coral',keywords:'timer pomodoro break'},
{id:'calc',name:'Calculator & converter',caption:'Numbers, units, and currency',category:'Everyday',icon:'calc',color:'blue',keywords:'math exchange rates currency'},
{id:'weather',name:'Weather',caption:'A quick look outside, anywhere',category:'Explore',icon:'weather',color:'blue',keywords:'forecast city temperature'},
{id:'wiki',name:'Wikipedia',caption:'Follow your curiosity',category:'Explore',icon:'wiki',color:'amber',keywords:'search research article learn'},
{id:'crypto',name:'Market watch',caption:'Public crypto prices at a glance',category:'Explore',icon:'crypto',color:'mint',keywords:'bitcoin ethereum solana prices'},
{id:'code',name:'HTML playground',caption:'Turn a small idea into a page',category:'Create',icon:'code',color:'blue',keywords:'code css javascript ide editor nirocode'},
{id:'vision',name:'Image studio',caption:'Explore a visual idea with AI',category:'Create',icon:'vision',color:'violet',keywords:'generate image art pollinations nirovision'},
{id:'files',name:'Files & shortcuts',caption:'Open a text file or find a link',category:'Everyday',icon:'files',color:'amber',keywords:'local import open portfolio'},
{id:'meet',name:'Video room',caption:'A place to meet, when you choose',category:'Connect',icon:'meet',color:'coral',keywords:'jitsi call microphone camera'},
{id:'chat',name:'Community room',caption:'Say hello to other visitors',category:'Connect',icon:'chat',color:'mint',keywords:'public global chat messages'},
{id:'settings',name:'Settings',caption:'Make this space feel like yours',category:'Workspace',icon:'settings',color:'slate',keywords:'theme accent wallpaper name appearance'},
{id:'sysmon',name:'About this workspace',caption:'What the browser can actually tell us',category:'Workspace',icon:'sysmon',color:'slate',keywords:'system browser network battery info'},
{id:'terminal',name:'Terminal',caption:'A command line for this workspace',category:'Workspace',icon:'code',color:'slate',keywords:'command line console help apps linux'},
];
export function findApps(query='',category='All apps'){const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);return apps.filter(app=>(category==='All apps'||app.category===category)&&words.every(word=>`${app.name} ${app.caption} ${app.keywords}`.toLowerCase().includes(word)));}
