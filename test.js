process.env.TZ='Europe/Lisbon';
const L=require('./ui/logic.js'),A=require('assert'),{MIN,H}=L;
const at=(k,h=10,m=0)=>{const d=L.day(k);d.setHours(h,m);return +d};
const S=(k,min,s='a')=>({id:k+s,s,start:at(k),end:at(k)+min*MIN,ms:min*MIN});
// meia-noite
let r=L.split([[at('2026-12-30',23,30),at('2026-12-31',0,45)]]);A.deepEqual(r.map(x=>x.ms/MIN),[30,45]);
r=L.split([[at('2026-12-30',10),at('2026-12-30',10,10)],[at('2026-12-30',11),at('2026-12-30',11,5)]]);A.equal(r[0].ms/MIN,15);
// mudança de hora: dia de 25h
A.equal(L.split([[at('2026-10-25',0),at('2026-10-26',0)]])[0].ms/H,25);A.equal(L.add('2026-10-24',2),'2026-10-26');A.equal(L.diff('2026-03-28','2026-03-30'),2);
// sequência
const g=[{from:'2026-01-01',min:60,rest:[]}],days=(a,n)=>Array.from({length:n},(_,i)=>S(L.add(a,i),60));
A.equal(L.streak([],g,'2026-12-30').n,0);
A.equal(L.streak(days('2026-12-28',2),g,'2026-12-30').n,2,'hoje por cumprir não quebra');
A.equal(L.streak(days('2026-12-26',2),g,'2026-12-30').n,0);
let x=L.streak([...days('2026-12-01',7),...days('2026-12-09',2)],g,'2026-12-10');A.equal(x.n,9);A.equal(x.days['2026-12-08'],'salvo');A.equal(x.saves,0);
A.equal(L.streak([S('2026-12-04',60),S('2026-12-07',60)],[{from:'2026-01-01',min:60,rest:[0,6]}],'2026-12-07').n,2);
A.equal(L.streak([S('2026-12-04',30),S('2026-12-05',60)],[{from:'2026-01-01',min:30,rest:[]},{from:'2026-12-05',min:60,rest:[]}],'2026-12-05').n,2,'mudar o objetivo não mexe no passado');
// ics
const ics=`BEGIN:VCALENDAR
BEGIN:VEVENT
UID:1
DTSTART;TZID=Europe/Lisbon:20260914T090000
DTEND;TZID=Europe/Lisbon:20260914T110000
RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261031T000000Z
EXDATE;TZID=Europe/Lisbon:20260916T090000
SUMMARY:AM2 - Teó
 rica
LOCATION:Sala 1\\, piso 2
BEGIN:VALARM
SUMMARY:nope
END:VALARM
END:VEVENT
BEGIN:VEVENT
UID:2
DTSTART:20270115T140000Z
DTEND:20270115T160000Z
SUMMARY:Exame de Física
END:VEVENT
BEGIN:VEVENT
UID:3
DTSTART;VALUE=DATE:20270110
SUMMARY:Entrega projeto
END:VEVENT
BEGIN:VEVENT
UID:4
DTSTART;TZID=America/New_York:20270115T090000
RRULE:FREQ=DAILY;COUNT=3
SUMMARY:x
END:VEVENT
END:VCALENDAR`.replace(/\n/g,'\r\n');
const ev=L.parseIcs(ics,at('2026-09-01'),at('2027-06-01'));
const c=ev.filter(e=>e.id[0]=='1');A.equal(c[0].title,'AM2 - Teórica');A.equal(c[0].loc,'Sala 1, piso 2');A.equal(c.length,13);
A(c.every(e=>new Date(e.start).getHours()==9),'9h antes e depois da mudança da hora');A(!c.some(e=>L.key(e.start)=='2026-09-16'));
A(ev.find(e=>e.id[0]=='2').exam&&ev.find(e=>e.id[0]=='3').exam&&!c[0].exam);A.equal(new Date(ev.find(e=>e.id[0]=='4').start).getHours(),14);A.equal(ev.filter(e=>e.id[0]=='4').length,3);
const sj=[{id:'m',name:'Análise Matemática II'},{id:'n',name:'Análise Matemática I'},{id:'f',name:'Física'},{id:'z',name:'Matemática'}];
A.equal(L.matchSubject('AM2 - Teórica',sj),'m');A.equal(L.matchSubject('Teste de analise matematica i',sj),'n');A.equal(L.matchSubject('Análise Matemática II T',sj),'m');A.equal(L.matchSubject('Exame de Física',sj),'f');A.equal(L.matchSubject('Jantar',sj),null);
// sugestão
const st={subjects:[{id:'a',name:'A'},{id:'b',name:'B',week:3}],sessions:[],exams:[{id:1,s:'a',title:'T',date:'2027-01-03',time:''}],events:[],links:{},hidden:[],classes:[{s:'a',day:3,from:'09:00',to:'11:00'}],goals:g,tasks:[]};
A.equal(L.suggest(st,'2026-12-30').s,'a');st.exams=[];A.equal(L.suggest(st,'2026-12-30').s,'b');
A.deepEqual(L.free(L.agenda(st,'2026-12-30'),600),{a:660,b:1320});A.equal(L.free([],1310),null);
A.equal(L.facts(st,'2026-12-30').ratio,0);
// plano de estudo
const wd=[1,2,3,4,5],pl={id:'p',from:'2026-12-28',to:'2027-01-08',days:wd,rev:true};
A.equal(L.studyDays('2026-12-28','2027-01-08',wd).length,10);A.deepEqual(L.studyDays('2027-01-02','2027-01-03',wd),[]);
A.deepEqual(L.spread(5,['a','b']),['a','a','a','b','b']);A.deepEqual(L.spread(2,['a','b','c','d']),['a','c']);A.deepEqual(L.spread(0,[]),[]);
A.deepEqual(L.reviews('2027-01-01',pl),['2027-01-04','2027-01-08']);A.deepEqual(L.reviews('2027-01-08',pl),[]);
A.deepEqual(L.lines('- Um\r\n\n • Dois \n3. Três'),['Um','Dois','3. Três']);
const tk=[{id:'1',plan:'p',due:'2026-12-28',done:'2026-12-28'},{id:'2',plan:'p',due:'2026-12-29'},{id:'3',plan:'p',due:'2026-12-30'},{id:'4',due:'2026-12-01'},{id:'5',plan:'p',rev:1,due:'2026-12-29'}],rs=L.respread(tk,pl,'2027-01-07');
A.deepEqual(rs.map(t=>t.due),['2026-12-28','2027-01-07','2027-01-08','2026-12-01','2027-01-07']);A.equal(tk[1].due,'2026-12-29');A.equal(L.respread(tk,pl,'2027-01-09'),null);
A.deepEqual(L.progress({tasks:tk},pl,'2026-12-30'),{n:3,done:1,late:2});
console.log('ok');
