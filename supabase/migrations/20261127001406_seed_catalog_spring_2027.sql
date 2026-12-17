-- Spring 2027 term and the first catalog sections (sample data).
insert into public.terms (id, name, add_drop_deadline, min_credits, max_credits, is_current)
values ('2027-SP', 'Spring 2027', '2027-01-22 23:59:00+00', 12, 18, true);

insert into public.courses (code, name, dept, credits, prereq, eligible, color, description) values
('CSC 3326','Database Systems','Computer Science',3,'CSC 2302',true,'#7267e8','Relational modeling, SQL, normalization, transactions and query processing, with a semester-long database project.'),
('CSC 4301','Artificial Intelligence','Computer Science',3,'CSC 3305',true,'#a56ddd','Search, knowledge representation, probabilistic reasoning and an introduction to machine learning.'),
('CSC 3327','Software Engineering','Computer Science',3,'CSC 2303',true,'#e36e9f','Requirements, design, testing and team-based delivery of a software product using agile practices.'),
('CSC 3318','Computer Architecture','Computer Science',4,'CSC 2301',true,'#3b9ba5','Instruction sets, pipelining, memory hierarchy and I/O, with weekly hardware labs.'),
('CSC 3351','Operating Systems','Computer Science',3,'CSC 2302',true,'#4f7fd9','Processes, scheduling, memory management, file systems and shell programming on POSIX systems.'),
('CSC 4308','Computer Networks','Computer Science',3,'CSC 3351',false,'#2f9c7c','Layered architectures, TCP/IP, routing, and network programming.'),
('MTH 3301','Probability & Statistics','Mathematics',3,'MTH 2304',false,'#e29348','Probability models, random variables, estimation and hypothesis testing.'),
('COM 1301','Public Speaking','Communication',3,'None',true,'#d9739b','Preparing and delivering informative and persuasive presentations.');

insert into public.sections (id, course_code, term_id, number, instructor, days, start_min, end_min, room, seats, capacity) values
('CSC3326-01','CSC 3326','2027-SP','01','Dr. Karim El Mansouri','{0,2}',600,680,'Building 4 · Room 202',8,35),
('CSC3326-02','CSC 3326','2027-SP','02','Dr. Karim El Mansouri','{1,3}',960,1040,'Building 4 · Room 105',14,35),
('CSC4301-01','CSC 4301','2027-SP','01','Dr. Sara Benali','{1,3}',600,680,'Building 6 · Room 301',4,30),
('CSC4301-02','CSC 4301','2027-SP','02','Dr. Sara Benali','{1,3}',870,950,'Building 6 · Room 301',3,30),
('CSC3327-01','CSC 3327','2027-SP','01','Prof. N. Alami','{1,3}',600,680,'Building 5 · Room 104',0,30),
('CSC3318-01','CSC 3318','2027-SP','01','Dr. Youssef Idrissi','{0,2,4}',780,830,'Building 7 · Lab 1',12,28),
('CSC3351-01','CSC 3351','2027-SP','01','Dr. Amine Rachidi','{0,2}',870,950,'Building 7 · Room 210',10,32),
('CSC4308-01','CSC 4308','2027-SP','01','Dr. Omar Tazi','{1,3}',960,1040,'Building 7 · Lab 3',7,25),
('MTH3301-01','MTH 3301','2027-SP','01','Dr. Laila Chraibi','{1,3}',510,590,'Building 2 · Room 012',5,40),
('COM1301-01','COM 1301','2027-SP','01','Ms. Hind Bennani','{0,2,4}',540,590,'Building 1 · Room 101',9,25);
