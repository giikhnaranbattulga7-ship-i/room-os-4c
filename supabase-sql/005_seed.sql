-- Rooms and the 4C timetable only.
-- Computers are not seeded. A row appears when agent.js heartbeats
-- (see /api/agent/heartbeat and app_write op pc.heartbeat).
-- To drop previously seeded demo PCs, run sql/remove_demo_pcs.sql.
-- This file does not delete existing computers, tickets, or bookings.

insert into rooms(id, name, kind, capacity, description, sort) values
  ('4C', '4C Компьютерийн лаб', 'lab', 25, 'ISMD-ийн хөгжүүлэлтийн гол лаб', 1),
  ('4B', '4B Компьютерийн лаб', 'lab', 24, 'Өгөгдлийн сан, сүлжээ', 2),
  ('4A', '4A Лекцийн танхим', 'lecture', 120, 'Лекцийн танхим', 3)
on conflict (id) do nothing;

insert into schedule(room_id, weekday, start_time, end_time, course_code, course_name, teacher, kind)
select v.room_id, v.weekday, v.start_time, v.end_time, v.course_code, v.course_name, v.teacher, v.kind
from (values
  ('4C'::text, 1, '09:40', '11:10', 'SWM231', 'Мобайл програм хангамжийн хөгжүүлэлт', 'Бямбадолгор', 'Лаборатори'),
  ('4C', 1, '13:30', '15:00', 'SWE334', 'Програм хангамжийн инженерчлэл', 'Т.Батболд', 'Лаборатори'),
  ('4C', 1, '15:10', '16:40', 'ISP324', 'Мэдээллийн системийн төсөл', 'Саранчимэг Н.', 'Лаборатори'),
  ('4C', 2, '09:40', '11:10', 'DBM433', 'Өгөгдлийн сангийн удирдлагын систем', 'Д.Ганбат', 'Лаборатори'),
  ('4C', 2, '11:20', '12:50', 'SWM231', 'Мобайл програм хангамжийн хөгжүүлэлт', 'Бямбадолгор', 'Лаборатори'),
  ('4C', 3, '08:00', '09:30', 'ISM435', 'Мэдээллийн аюулгүй байдлын менежмент', 'Э.Оюунчимэг', 'Лаборатори'),
  ('4C', 3, '13:30', '15:00', 'SWM231', 'Мобайл програм хангамжийн хөгжүүлэлт', 'Бямбадолгор', 'Лаборатори'),
  ('4C', 4, '09:40', '11:10', 'ISP324', 'Мэдээллийн системийн төсөл', 'Саранчимэг Н.', 'Лаборатори'),
  ('4C', 4, '15:10', '16:40', 'DBM433', 'Өгөгдлийн сангийн удирдлагын систем', 'Д.Ганбат', 'Лаборатори'),
  ('4C', 5, '08:00', '09:30', 'SWE334', 'Програм хангамжийн инженерчлэл', 'Т.Батболд', 'Лаборатори'),
  ('4C', 5, '11:20', '12:50', 'ISM435', 'Мэдээллийн аюулгүй байдлын менежмент', 'Э.Оюунчимэг', 'Лаборатори')
) as v(room_id, weekday, start_time, end_time, course_code, course_name, teacher, kind)
where not exists (
  select 1 from schedule s
  where s.room_id = v.room_id and s.weekday = v.weekday and s.start_time = v.start_time and s.course_code = v.course_code
);
