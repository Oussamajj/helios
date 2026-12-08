create table if not exists members (
 id varchar(60) primary key, name varchar(100) not null, phone varchar(20) unique not null,
 role varchar(16) not null, password_hash varchar(220) not null, enabled boolean not null default true,
 failures int not null default 0, locked_until bigint not null default 0
);
create table if not exists sessions (token varchar(64) primary key, member_id varchar(60) references members, expires bigint not null);
create table if not exists challenges (
 id varchar(60) primary key, phone varchar(20) unique not null, name varchar(100) not null, password_hash varchar(220) not null,
 code_hash varchar(220) not null, expires bigint not null, attempts int not null default 0
);
