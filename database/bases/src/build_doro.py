"""Generate isolated, inactive catalogue records. Values in mm, kg/m, cm4. No inferred prices."""
import json,sqlite3,re
from pathlib import Path
BASE=Path(__file__).resolve().parent.parent
brands=["D'oro Aluminium","GOLD Aluminium Kazakhstan","GF 50"]
systems=[]
def system(code,name,kind,depth,geo,span,src,note,brand=0,**kw):
 global S,A,R,F
 b=brands[brand]
 frame,sash,imp,lap,fin,gap=geo
 S=dict(code=code,brand=b,name=b+' '+name,kind=kind,material='alu',data_status='est',data_source=src,data_note='Контрольная база. Не в цех. Цены и ограничения проверить. '+note,depth_mm=depth,chambers=3 if depth==65 else 1,glass_min=span[0],glass_max=span[1],frame_h=frame,sash_h=sash,mullion_h=imp,sash_overlap=lap,glass_bite=fin,glass_gap=gap,bead_add=fin,bead_butt=fin,mullion_add=fin,mullion_joint='mech',seal_rules=1,weld_allow=0,active=0,sort=800+len(systems),openings=dict(window='turn,tilt_turn,tilt,shtulp',door='door_in,door_out,shtulp',facade='')[kind],max_sash_w=0,max_sash_h=0,max_sash_kg=0,**kw)
 if kind!='facade':S['thermal']='warm' if depth==65 else 'cold'
 A={};R=[];F=[]
 systems.append((S,A,R,F))
def art(sku,name,role='kit',weight=None,j=None,unit='м',**fields):
 assert sku not in A,sku
 a=dict(sku=sku,name=name+' '+sku,role=role,unit=unit,active=fields.pop('active',1),data_source=S['data_source'],data_status='est',price=0,waste_pct=0,**fields)
 if weight:a['weight_kg_m']=weight
 if j:a['j_cm4']=j
 if weight and (S['depth_mm']==65 or S['kind']=='facade'):a['whip_len']=6000
 A[sku]=a
def piece(sku,title,**kw):art(sku,title,unit='шт',**kw)
def rule(sku,per,qty,label,enabled=1):
 assert sku in A and qty>0
 R.append(dict(name=label+' · '+sku,per=per,qty=qty,cond='any',round_up=0,offset_mm=0,min_qty=0,active=enabled,sort=10+len(R),sku=sku))
def mull(sku,qty):
 for key,n,title in [('joint_t_mech',1,'Т-стык'),('joint_sash_mullion',1,'Т-стык в створке'),('joint_cross',2,'Крест, проверить два торца')]:
  rule(sku,key,qty*n,title,int(n==1))
def seals(warm):
 for n,mm in [(1,2),(3,4),(4,6),(5,8)]:art('EPDM000'+str(n),'Уплотнитель '+str(mm)+' мм','seal_glass')
 if warm:art('EPDM0002','Уплотнитель 4 мм наружный','seal_glass')
 for n in (['0057','0043','7522','0024','0041'] if warm else ['0057','0043']):art('EPDM'+n,'Уплотнитель')
 piece('CLS.00.W0160','Выравнивающий уголок')
 piece('PVC.WD.0002.L100' if warm else 'PVC.CS.01','Опора заполнения')
 # 4-1. Exact points, never interpolate.
 pairs=([(22,40,5),(24,40,4),(26,40,3),(28,39,5),(30,39,4),(32,39,3),(34,38,5),(36,38,4),(38,38,3)] if warm else [(6,40,3),(10,39,4),(16,38,4),(20,49,5),(24,49,3)])
 for i in dict.fromkeys(p[1] for p in pairs):
  mm=[p[0] for p in pairs if p[1]==i]
  w,j=({40:(.309,.84),39:(.29,.79),38:(.25,.68)} if warm else {40:(.319,.92),39:(.299,.86),38:(.259,.74),49:(.217,.74)})[i]
  art('AWD75.0'+str(i),'Штапик','bead',w,j,glass_from=min(mm),glass_to=max(mm))
 for mm,i,n in pairs:F.append(dict(glass_from=mm,glass_to=mm,bead_sku='AWD75.0'+str(i),seal_sku='EPDM000'+str(n),active=1,sort=mm,note='4-1. Внешний EPDM0001'))
 S['bead_table']=1
 rule('EPDM0001','glass_m',1,'Наружный контур 4-1')
for door in [False,True]:
 system('DORO-CS45'+('-D' if door else ''),'CS45 · '+('двери' if door else 'окна'),'door' if door else 'window',45,(76,95,85,28,22,7) if door else (63,82,85,28,22,7),(6,24),'CS45 12.06.26 · 2-1…2-6, 4-1, 7-1…9-8','Дробные размеры двери 75,5 и 59,5 в проверочном расчёте. Сверить уплотнения и пороги.' if door else 'Сверить тягу, контуры уплотнения и штульп.',shtulp_gap=5,shtulp_add=-33,**(dict(threshold_h=12,threshold_add=0,threshold_overlap=0) if door else {}))
 if door:
  art('CS45.04','Рама дверная 75,5','frame',.929,10.73)
  art('CS45.06','Створка внутрь','sash',1.11,12.81)
  art('CS45.05','Створка наружу','sash_out',1.11,11.79)
  art('CS45.07','Порог','threshold',.622,.74)
  art('CS45.08','Штульп двери','addon',.804,5.79,conn_kind='shtulp')
  art('CS45.13','Адаптер порога','kit',.179,.22)
  piece('08.02-39.9','Угловая закладная 34 мм',note='5,805 кг/м до резки, 7-3')
  for i in [1,2,3]:piece('PVCP.CS.450'+str(i),'Заглушки A/B')
  for side in 'AB':piece('PVCP.WD75.005_'+side,'Заглушка штульпа');rule('PVCP.WD75.005_'+side,'shtulp',1,'Штульп')
 else:
  art('CS45.01','Рама','frame',.938,10.23)
  art('CS45.02','Створка','sash',1.107,16.32)
  art('CS45.09','Штульп окна','addon',.858,9.12,conn_kind='shtulp')
  for i,name,w,j in [(10,'Адаптер T',.736,6.71),(11,'Адаптер Z',.602,4.72),(12,'Поворот 90°',.801,9.62)]:art('CS45.'+str(i),name,'addon',w,j)
  piece('08.02-26.9','Угловая закладная 41,6 мм',note='4,809 кг/м до резки, 7-2')
  art('03-127','Тяга по фурнитуре')
  for side in 'AB':piece('PVCP.CS.4504_'+side,'Заглушка штульпа');rule('PVCP.CS.4504_'+side,'shtulp',1,'Штульп')
 art('CS45.03','Импост','mullion',1.048,11.54)
 piece('CS45.14','Закладная импоста 26,9 мм',note='0,763 кг/м до резки, 7-4')
 seals(False);mull('CS45.14',1)
 for part,label in [('frame','Рама'),('sash','Створка')]:
  rule('08.02-39.9' if door else '08.02-26.9','joint_corner_'+part,1,label+' · угол')
  rule('CLS.00.W0160','joint_corner_'+part,1 if part=='frame' else 2,label+' · выравнивание',int(not door))
for i,(frame,sash,imp,fw,sw,mw,corner,fl,sl) in enumerate([
 ('01.02','07.08','13.02',54,74,76,'75.20-94',(10.3,18.5),(5.1,26.5)),
 ('03.04','09.10','14.04',63,83,85,'75.20-93',(10.3,18.5),(5.1,26.5)),
 ('05.06','11.12','15.06',76,96,98,'75.50-98',(10.3,18.5),(5.1,26.5))]):
 system('DORO-AWD65-'+str(fw),'AWD 65 · окно '+str(fw),'window',65,(fw,sw,mw,28,22,5),(22,38),'AWD 65 · 2-1, 2-2, 3-7, 4-1, 5-1…5-4','Сечения и пары закладных 3-7. Вычеты по сечениям, сверить пробную сборку. Термомост 29 мм.')
 for sku,title,role,data in [(frame,'Рама','frame',[(1.27,17.64),(1.43,19.99),(1.64,23.34)]),(sash,'Створка','sash',[(1.5,28.65),(1.65,28.65),(1.87,33.26)]),(imp,'Импост','mullion',[(1.4,19.66),(1.56,22.31),(1.78,25.92)])]:
  art('AWD65.'+sku,title,role,*data[i])
 art('AWD65.30.31','Штульп','addon',1.24,15.89,conn_kind='shtulp')
 piece('PVCP.WD65.004','Комплект заглушек штульпа');rule('PVCP.WD65.004','shtulp',1,'Штульп')
 for part,lens in [('frame',fl),('sash',sl)]:
  for v in lens:
   sku=corner+'-L'+str(v);piece(sku,'Уголок '+str(v)+' мм');rule(sku,'joint_corner_'+part,1,'Угол '+('рамы' if part=='frame' else 'створки'))
 if i!=2:
  for code,length in [('043',[18,26.9][i]),('044',[18,26.9][i])]:
   sku='AWD75.'+code+'-L'+str(length);piece(sku,'Закладная импоста '+str(length)+' мм');mull(sku,1)
 else:S['data_note']+=' Нет карты Т-стыка 15.06 на 3-7.'
 for code,title,w,j in [('24.25','Адаптер',1.20,14.66),('01.27','Поворот 90–180°',1.61,13.05),('02.29','Поворот 90°',1.73,30.29)]:art('AWD65.'+code,title,'addon',w,j)
 for n in ('041','042','043','044'):
  art('AWD75.'+n,'Профиль из раздела 2-5','kit',{'041':.207,'042':.21,'043':.546,'044':.99}[n])
 seals(True)
for out in [False,True]:
 system('DORO-AWD65-'+('T' if out else 'Z'),'AWD 65 · дверь '+('T наружу' if out else 'Z внутрь'),'door',65,(69,97,85,21,22,5),(22,38),'AWD 65 · 2-2…2-6, 6-1…6-4','Рама 68,5. Термомост 24 мм. Сверить вычеты и длины закладных, пороги 14/25 мм.',threshold_h=14,threshold_add=0)
 S['openings']=('door_out' if out else 'door_in')+',shtulp'
 art('AWD65.'+('16.17' if out else '18.19'),'Рама дверная','frame',1.66,23.48 if out else 23.14)
 art('AWD65.'+('20.21' if out else '22.23'),'Створка дверная','sash_out' if out else 'sash',1.88,27.32 if out else 28.73)
 art('AWD65.'+('32.33' if out else '34.35'),'Штульп','addon',1.09 if out else 1.18,11.39 if out else 12.32,conn_kind='shtulp')
 art('AWD65.36.37','Порог 14 мм','threshold',.81,.60)
 art('AWD65.46.47','Порог 25 мм','threshold',1.04,1.79)
 art('AWD75.045','Адаптер порога','kit',.14,.11)
 for n in ['001','002','003','005']:piece('PVCP.WD65.'+n,'Ресивер замка' if n=='005' else 'Заглушки A/B')
 rule('PVCP.WD65.003','shtulp',1,'Штульп')
 for sku,w,j in [('75.51-98',4.002,84.11),('75.50-98',3.703,72.07),('75.50-97',3.469,63.72)]:art(sku,'Профиль угловой закладной','kit',w,j)
 seals(True)
for d in [False,True]:
 system('GOLD-45-'+('D' if d else 'W'),'45 Серия · '+('двери' if d else 'окна'),'door' if d else 'window',45,(57,84 if d else 60,73,21,15,5),(6,24),'45 Серия · 2-1…4-1, 7-1…8-4','Геометрия 56,9 / 72,6 в проверочном расчёте. Штапики 4550/4551 на 2-2 и 4-1 противоречат друг другу.',1,shtulp_add=-27,shtulp_gap=5,threshold_h=20,threshold_add=0)
 art('4510','Рама 56,9','frame',.732,10.54)
 art('4581' if d else '4580','Створка','sash',.920 if d else .879,10.705 if d else 12.25)
 art('4520','Импост 72,6','mullion',.818,9.3)
 art('4511','Штульп','addon',.738,7.18,conn_kind='shtulp')
 if d:
  art('2049','Порог','threshold',.505,.55);piece('PVCP.45.01','Заглушки порога A/B')
  art('4512','Разворотный профиль','addon',.536,4.62)
 else:
  for code,title,w,j in [('4560','Рама 41,6',.732,10.54),('4530','Стойка',.764,13.316),('4532','Стойка',.986,23.54),('4531','Стойка',.967,20.258),('02-116','Труба',.872,18.942),('4521','Импост',1.387,52.65),('4540','Комбинированная крышка',.248,.22),('4541','Крышка 18',.218,.21),('4542','Крышка 6',.278,.23),('4570','Соединитель стойки',.874,3.755)]:art(code,title,'addon',w,j)
  art('03-127','Тяга под фурнитуру')
 for code,w in [('4550',.215),('4551',.170)]:art(code,'Проверить штапик','bead',w,active=0)
 for code in ['CON11-04','CON07-04','CON-01','CON-02']:art(code,'Уплотнитель')
 for code in ['CON11-04','CON07-04']:rule(code,'glass_m',1,'Периметр заполнения')
 for part,sku in [('frame','03-132-L42.2'),('sash','03-136-L42.2' if d else '03-131-L42.2')]:
  piece(sku,'Угловая закладная 42,2 мм');rule(sku,'joint_corner_'+part,1,'Угол рамы' if part=='frame' else 'Угол створки')
 piece('PVCP.45.02','Заглушки A/B');rule('PVCP.45.02','shtulp',1,'Штульп')
 piece('4553','Комплект импостовых закладных 28,4 мм',note='Профиль 4553.1, 2-2');mull('4553',1)
 piece('DIN7981-4.2X35','Саморез штульпа')
system('GF50-STD','Стойка и ригель · стандартное остекление','facade',82,(50,0,50,0,0,0),(4,62),'GF 50 · 3, 5-1, 5-2, 7-1…7-9','Узлы подбирать в проверке, по торцам ригеля. Вычет заполнения и статический подбор не заданы.',2)
def gf(n):return 'GF50.'+str(n)+('.XX' if n<3000 or 5400<=n<6000 or 6200<=n<6300 else '.00')
def group(role,title,nums,weights,inertias=None):
 assert len(nums)==len(weights)
 for i,n in enumerate(nums):
  art(gf(n),title,role,weights[i],inertias[i] if inertias else None)
posts=[1004,1005,1006,1007,1008,1009,1011,1013,1014,1016,1017]
group('frame','Стойка',posts,[1.503,1.746,1.982,2.109,2.328,2.6,2.9,3.311,3.6,3.714,4],[42.41,78.19,131.65,177.57,231.1,288.34,381.17,520.06,623.62,707.98,885.96])
group('mullion','Ригель',range(2001,2018),[.59,.924,1.188,1.457,1.627,1.826,1.993,2.14,2.359,2.072,2.444,2.597,2.889,2.775,3.048,3.158,3.45],[5.79,4.08,15.76,42.02,74.39,121.13,168.47,204.15,247.02,213.01,298.21,318.76,428.79,438.09,523.55,593.4,753.41])
group('kit','Соединитель стойки',[n+2000 for n in posts],[1.573,1.854,2.132,2.345,2.472,2.605,2.807,2.991,3.218,3.765,3.958])
group('kit','Закладная',[4001,4002,4003,4004],[1.137,1.253,6.657,1.746])
group('fac_press','Прижим',[6101,6102],[.332,.516])
group('fac_cap','Крышка',range(6201,6218),[.252,.301,.343,.369,.397,.411,.366,.652,.816,1.143,1.369,2.319,1.239,1.806,2.495,2.566,2.858])
for i,w in enumerate([.164,.201,.241,.272,.309,.49,.536,.601,.658]):
 art(gf(5001+i),'Опора','bead',w,glass_from=10+i*6,glass_to=14+i*6)
group('kit','Усиленная опора',[5102,5103,5104,5105,5106,5111,5112,5113,5114,5115,5116],[1.338,1.469,1.65,1.778,1.905,.576,.723,.816,.964,1.055,1.16])
group('kit','Профиль по листам 3-19…3-24',[5401,5402,5403,5404,5405,5406,5511,5512,5513,5514,5521,5522,5523,5524,5531],[.079,.125,.181,.215,.249,.309,.147,.153,.159,.167,.434,.479,.516,.641,.927])
group('kit','Крепление',[8001,8002,8101,8102,8103,8201,8202],[.397,.232,5.029,1.656,2.37,1.341,.374])
for code,name in [('5507','Monticelli MAKALU'),('PP0455.50','Master'),('CCEP.0082','Дренажный мостик'),('WN127-3.9x14','Винт'),('ISO4762-5.5x13','Винт')]:piece(code,name)
for n in (65,66,67,68,69,70,64):art('19-18'+str(n),'Уплотнитель','seal_glass')
for n in range(1,7):art('118110'+str(n),'Термомост')
for n in range(20,75,6):piece('ISO4762-5.5x'+str(n),'Винт прижима')
for sku in ['5507','PP0455.50']:rule(sku,'joint_fac',1,'Вариант стыка по торцам ригеля',0)
# Native pwbase export and migration use the same source records.
def export(b):
 out=dict(format='proplex-windows-base',version=1,kind='profile',exported_at='2026-12-20T00:00:00+05:00',with_prices=False,brand=dict(name=b),general=[],systems=[])
 for s,a,r,f in systems:
  if s['brand']!=b:continue
  rr=[]
  for row in r:
   ref=row['sku']
   rr.append({k:v for k,v in row.items() if k!='sku'}|dict(article=dict(sku=ref,role=a[ref]['role'],own=True)))
  out['systems'].append(dict(system={k:v for k,v in s.items() if k!='brand'},articles=list(a.values()),kit_rules=rr,bead_fit=f,glazing_rules=[],sash_limits=[],off=[],hardware=[]))
 # Only portable exports. Keep migration 132 reproducible for existing installations.
 for entry in out['systems']:
  code=entry['system']['code']
  rules=entry['kit_rules']
  for rule in rules:
   if rule['per']=='joint_cross' and rule['qty']==2:
    rule['active']=1
  if code in ('DORO-AWD65-54','DORO-AWD65-63'):
   for part,n in [('frame',1),('sash',2)]:
    row=next(x for x in out['systems'][0]['kit_rules'] if x['per']=='joint_corner_'+part and x['article']['sku']=='CLS.00.W0160')
    rules.append(dict(row,sort=10+len(rules),note='AWD 65 · 5-2, 5-4 · сверить с картой сборки'))
  if code=='GF50-STD':
   def aux(sku,name):
    entry['articles'].append(dict(sku=sku,name=name,role='kit',unit='шт',active=1,data_source='GF50 · 5.1-1, 5-2 · внутренний код',data_status='est',price=0,waste_pct=0))
   aux('GF50-WASHER-10.2x5.8x2','Шайба прижима 10,2 × 5,8 × 2 мм')
   for width in [10,14,20,26,32,38,44,50,56,62]:
    for h in ([3,1] if width<=38 else [3]):
     aux(f'GF50-PAD-{width}x{h}-L100',f'Подкладка {width} × {h} × 100 мм')
 return out
for brand,fn in zip(brands,['Doro','Gold45','GF50']):
 (BASE/(fn+'.pwbase.json')).write_text(json.dumps(export(brand),ensure_ascii=False,indent=1)+'\n',encoding='utf-8')
print('systems, articles, rules, fits',len(systems),*[sum(len(x[i]) for x in systems) for i in range(1,4)])
def val(x):
 if x is None:return 'NULL'
 if isinstance(x,str):return "'"+x.replace("'","''")+"'"
 return str(x)
def names(keys):return ','.join('○'+k+'○' for k in keys).replace('○',chr(96))
sql=['SET NAMES utf8mb4','START TRANSACTION']
def insert(table,fields,refs,guard):
 cols=names(list(fields)+list(refs))
 vals=','.join([val(v) for v in fields.values()]+list(refs.values()))
 sql.append(f'INSERT INTO pw_{table} ({cols}) SELECT {vals} WHERE {guard}')
for b in brands:
 guard="kind='profile' AND name="+val(b)
 sql.append(f'SET @doro_bid = (SELECT MIN(id) FROM pw_brands WHERE {guard})')
 insert('brands',dict(kind='profile',name=b,active=1),{},'@doro_bid IS NULL')
 sql.append(f'SET @doro_bid = (SELECT MIN(id) FROM pw_brands WHERE {guard})')
 for s,a,r,f in systems:
  if s['brand']!=b:continue
  sql.append("SET @doro_fresh = (SELECT COUNT(*)=0 FROM pw_systems WHERE code="+val(s['code'])+' OR name='+val(s['name'])+')')
  insert('systems',s,dict(brand_id='@doro_bid'),'@doro_fresh=1 AND @doro_bid IS NOT NULL')
  sql.append("SET @doro_sid = (SELECT MIN(id) FROM pw_systems WHERE code="+val(s['code'])+' AND brand_id=@doro_bid AND @doro_fresh=1)')
  for row in a.values():insert('articles',row,dict(system_id='@doro_sid'),'@doro_sid IS NOT NULL')
  def lookup(sku):
   assert sku in a
   return '(SELECT id FROM pw_articles WHERE system_id=@doro_sid AND sku='+val(sku)+' LIMIT 1)'
  for row in r:
   insert('kit_rules',{k:v for k,v in row.items() if k!='sku'},dict(system_id='@doro_sid',article_id=lookup(row['sku'])),'@doro_sid IS NOT NULL')
  for row in f:
   insert('bead_fit',{k:v for k,v in row.items() if not k.endswith('_sku')},dict(system_id='@doro_sid',bead_id=lookup(row['bead_sku']),seal_id=lookup(row['seal_sku'])),'@doro_sid IS NOT NULL')
sql.append('COMMIT')
(BASE.parent/'migrations'/'132_doro_catalog.sql').write_text('-- Generated by database/bases/src/build_doro.py. Preview systems only. Keep existing systems and prices.\n'+';\n'.join(sql)+';\n')
# Replay portable INSERT/SELECT statements twice, substituting MySQL session variables.
con=sqlite3.connect(':memory:',isolation_level=None)
for t in ('brands','systems','articles','kit_rules','bead_fit'):
 keys=set()
 for q in sql:
  if q.startswith('INSERT INTO pw_'+t+' '):keys.update(q.split('(',1)[1].split(')',1)[0].split(','))
 con.execute('CREATE TABLE pw_'+t+'(id INTEGER PRIMARY KEY,'+','.join(sorted(keys))+')')
con.execute("INSERT INTO pw_systems (name,code,active) VALUES ('AL HAUSE','AH-XJ65K',1)")
for run in range(2):
 params={}
 for q in sql[1:]:
  if q.startswith('SET '):
   key,x=q[4:].split(' = ',1);params[key[1:]]=con.execute('SELECT '+x,params).fetchone()[0]
  else:con.execute(q.replace('START TRANSACTION','BEGIN'),params)
 for table,count in zip(('brands','systems','articles','kit_rules','bead_fit'),(3,len(systems)+1,*[sum(len(x[i]) for x in systems) for i in range(1,4)])):
  assert con.execute('SELECT COUNT(*) FROM pw_'+table).fetchone()[0]==count
 assert con.execute('SELECT code FROM pw_systems WHERE active=1').fetchall()==[('AH-XJ65K',)]
 for t,field in [('kit_rules','article_id'),('bead_fit','bead_id'),('bead_fit','seal_id')]:
  assert not con.execute('SELECT x.id FROM pw_'+t+' x LEFT JOIN pw_articles a ON a.id=x.'+field+' AND a.system_id=x.system_id WHERE a.id IS NULL').fetchall()
print('Replay OK')
