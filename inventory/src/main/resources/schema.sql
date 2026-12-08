create table if not exists parts (
 id varchar(60) primary key, sku varchar(40) unique not null, name varchar(140) not null,
 unit varchar(40) not null, on_hand int not null check(on_hand>=0), threshold_qty int not null check(threshold_qty>=0)
);
create table if not exists orders (
 id varchar(60) primary key, project_id varchar(60) not null, project_title varchar(140) not null,
 part_id varchar(60) references parts, qty int not null check(qty>0), member_id varchar(60) not null,
 member_name varchar(100) not null,status varchar(20) not null,created_at timestamp default current_timestamp not null,
 request_key varchar(60) not null,unique(member_id,request_key)
);
