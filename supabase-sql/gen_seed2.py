import json, random
random.seed(11)
def q(s): return "null" if s is None else "'"+str(s).replace("'","''")+"'"
o=["delete from commands; delete from issues; delete from schedule; delete from bookings; delete from heartbeats; delete from pcs; delete from rooms;"]
rooms=[("4C","4C Компьютерийн лаб","lab",25,"ISMD-ийн хөгжүүлэлтийн гол лаб · 25 компьютер",1),("4B","4B Компьютерийн лаб","lab",24,"Өгөгдлийн сан, сүлжээ",2),("4A","4A Лекцийн танхим","lecture",120,"Лекцийн танхим",3)]
for r in rooms: o.append(f"insert into rooms(id,name,kind,capacity,description,sort) values ({q(r[0])},{q(r[1])},{q(r[2])},{r[3]},{q(r[4])},{r[5]});")
base={"node":"22.11.0","npm":"10.9.0","git":"2.47.1","python":"3.12.7","vscode":"1.96.2","eas":"16.3.0","android_studio":"2024.2.1","java":"17.0.12"}
for n in range(1,26):
    t=dict(base); status="working"; online=True; idle=random.randint(0,240); disk=round(random.uniform(40,160),1); note=None
    if n in (4,15): t["node"]="16.20.2"; t["npm"]="8.19.4"; t.pop("eas",None)
    if n==9: [t.pop(k) for k in ("node","npm","eas")]
    if n in (8,19): t.pop("android_studio")
    if n==21: t.pop("eas")
    if n==17: disk=6.2
    if n==12: status="broken"; online=False; note="Дэлгэц асахгүй"
    if n in (3,6,14,23,25): idle=random.randint(3600,14000)
    r=(n-1)//5+1; c=(n-1)%5+1
    o.append(f"insert into pcs(id,room_id,label,row_no,col_no,seat,status,hostname,os,platform,cpu_model,ram_gb,disk_gb,cpu_pct,ram_pct,disk_free_gb,latency_ms,idle_sec,internet,online,last_seen,agent_version,tools,is_demo,note) values ('4C-{n:02d}','4C','PC-{n:02d}',{r},{c},{n},{q(status)},'UFE-4C-PC{n:02d}','Windows 11 Education 23H2','win32','Intel Core i5-12400',{8 if n in (5,20) else 16},256,{random.randint(3,30)},{random.randint(30,65)},{disk},{random.randint(8,40)},{idle},true,{str(online).lower()},now(),'1.0.0',{q(json.dumps(t))}::jsonb,true,{q(note)});")
slots=[("08:00","09:30"),("09:40","11:10"),("11:20","12:50"),("13:30","15:00"),("15:10","16:40"),("16:50","18:20")]
S={1:[(1,"SWM231","Мобайл програм хангамжийн хөгжүүлэлт","Бямбадолгор"),(3,"SWE334","Програм хангамжийн инженерчлэл","Т.Батболд"),(4,"ISP324","Мэдээллийн системийн төсөл","Саранчимэг Н.")],
2:[(1,"DBM433","Өгөгдлийн сангийн удирдлагын систем","Д.Ганбат"),(2,"SWM231","Мобайл програм хангамжийн хөгжүүлэлт","Бямбадолгор")],
3:[(0,"ISM435","Мэдээллийн аюулгүй байдлын менежмент","Э.Оюунчимэг"),(3,"SWM231","Мобайл програм хангамжийн хөгжүүлэлт","Бямбадолгор")],
4:[(1,"ISP324","Мэдээллийн системийн төсөл","Саранчимэг Н."),(4,"DBM433","Өгөгдлийн сангийн удирдлагын систем","Д.Ганбат")],
5:[(0,"SWE334","Програм хангамжийн инженерчлэл","Т.Батболд"),(2,"ISM435","Мэдээллийн аюулгүй байдлын менежмент","Э.Оюунчимэг")]}
for d,l in S.items():
  for si,code,nm,t in l: o.append(f"insert into schedule(room_id,weekday,start_time,end_time,course_code,course_name,teacher,kind) values ('4C',{d},'{slots[si][0]}','{slots[si][1]}','{code}',{q(nm)},{q(t)},'Лаборатори');")
I=[("4C-12","компьютер","өндөр","PC-12-ийн дэлгэц асахгүй байна","Монитор тэжээлтэй ч дүрс гарахгүй.","HDMI/DP кабель, тэжээлийг шалгаж, өөр монитортой туршина.","Лабын инженер","new",3),
("","проектор","яаралтай","4C-ийн проектор анивчаад унтарна","Хичээлийн өмнө проектор асаад 1 минутын дараа унтарч байна.","Хөргөлтийн шүүрийг цэвэрлэж, чийдэнгийн цагийг шалгана.","Техникийн ажилтан","progress",1),
("","температур","дунд","Танхим хэт халуун (28°C)","Үдээс хойш компьютерууд халж байна.","Агааржуулалтыг асааж, цонх сэлгэнэ.","Аж ахуйн алба","new",5),
("","цахилгаан","өндөр","3-р эгнээний розетка ажиллахгүй","Ноутбук цэнэглэх боломжгүй.","Автомат таслуурыг шалгаж, цахилгаанчинд мэдэгдэнэ.","Цахилгаанчин","new",20),
("4C-04","програм хангамж","дунд","PC-04 дээр Node.js хуучин","Expo төсөл Node 16 дээр ажиллахгүй.","Node.js 22 LTS суулгана.","Лабын инженер","new",26),
("","интернэт","дунд","Wi-Fi тасалддаг","UFE-Student 10 минут тутам тасарна.","AP-г дахин ачаалж, сувгийг шалгана.","Сүлжээний админ","done",72)]
for pc,cat,sev,t,s,f,resp,st,h in I:
  o.append(f"insert into issues(room_id,pc_id,category,severity,title,summary,suggested_fix,responsible,status,reporter,created_at,updated_at) values ('4C',{q(pc) if pc else 'null'},{q(cat)},{q(sev)},{q(t)},{q(s)},{q(f)},{q(resp)},{q(st)},'Оюутан',now()-interval '{h} hours',now()-interval '{max(h-1,0)} hours');")
o.append(open("003_secret.sql").read())
open("005_seed.sql","w").write("\n".join(o)); print(len(o))
