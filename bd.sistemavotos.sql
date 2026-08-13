create database sistema_votos;
use sistema_votos;

create table usuarios (
id_usuario int auto_increment primary key,
carnet varchar(20) UNIQUE NOT NULL,
password varchar(255) NOT NULL,
nombre varchar(50) NOT NULL,
rol_sistema enum('votante', 'comite') NOT NULL,
voto_realizado boolean NOT NULL default false
);

create table planillas (
id_planilla int auto_increment primary key,
nombre_planilla varchar(50) unique not null,
nombre_presidente varchar(50) not null,
nombre_vicepresidente varchar (50) not null,
nombre_secretario varchar (50) not null,
nombre_tesorero varchar (50) not null
);

create table votos (
id_voto int auto_increment primary key,
id_planilla_FK int NOT NULL,
constraint FK_planilla_votos
foreign key (id_planilla_FK)
references planillas(id_planilla)
);

create table estado_votacion (
id_estado tinyint unsigned primary key,
votacion_abierta boolean not null default true,
constraint CHK_unico_estado check (id_estado = 1)
);

insert into estado_votacion (id_estado, votacion_abierta) values (1, true);
