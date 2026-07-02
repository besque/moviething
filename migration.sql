BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> f0daf04b0752

CREATE TABLE users (
    id SERIAL NOT NULL, 
    username VARCHAR(50) NOT NULL, 
    email VARCHAR(225) NOT NULL, 
    hashed_password VARCHAR NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (email), 
    UNIQUE (username)
);

INSERT INTO alembic_version (version_num) VALUES ('f0daf04b0752') RETURNING alembic_version.version_num;

-- Running upgrade f0daf04b0752 -> 67635a7274a5

UPDATE alembic_version SET version_num='67635a7274a5' WHERE alembic_version.version_num = 'f0daf04b0752';

-- Running upgrade 67635a7274a5 -> 4cb164a48df3

CREATE TYPE statusenum AS ENUM ('watched', 'want_to_watch', 'skipped');

CREATE TYPE swipemodeenum AS ENUM ('watched', 'discovery');

CREATE TABLE user_movie (
    id SERIAL NOT NULL, 
    user_id INTEGER NOT NULL, 
    movie_id INTEGER NOT NULL, 
    status statusenum NOT NULL, 
    swipe_mode swipemodeenum NOT NULL, 
    rating DECIMAL(2, 1), 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id)
);

UPDATE alembic_version SET version_num='4cb164a48df3' WHERE alembic_version.version_num = '67635a7274a5';

-- Running upgrade 4cb164a48df3 -> 07d3cbd65bd0

CREATE TABLE follows (
    id SERIAL NOT NULL, 
    follower_id INTEGER NOT NULL, 
    following_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(follower_id) REFERENCES users (id), 
    FOREIGN KEY(following_id) REFERENCES users (id)
);

UPDATE alembic_version SET version_num='07d3cbd65bd0' WHERE alembic_version.version_num = '4cb164a48df3';

-- Running upgrade 07d3cbd65bd0 -> f5ab20729bba

CREATE TYPE actionenum AS ENUM ('watched', 'rated', 'want_to_watch');

CREATE TABLE feed_items (
    id SERIAL NOT NULL, 
    user_id INTEGER NOT NULL, 
    actor_id INTEGER NOT NULL, 
    action_type actionenum NOT NULL, 
    movie_id INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(actor_id) REFERENCES users (id), 
    FOREIGN KEY(user_id) REFERENCES users (id)
);

UPDATE alembic_version SET version_num='f5ab20729bba' WHERE alembic_version.version_num = '07d3cbd65bd0';

-- Running upgrade f5ab20729bba -> 37cc71d417c1

CREATE TABLE taste_similarity (
    id SERIAL NOT NULL, 
    user_id_a INTEGER NOT NULL, 
    user_id_b INTEGER NOT NULL, 
    score FLOAT NOT NULL, 
    computed_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id_a) REFERENCES users (id), 
    FOREIGN KEY(user_id_b) REFERENCES users (id)
);

UPDATE alembic_version SET version_num='37cc71d417c1' WHERE alembic_version.version_num = 'f5ab20729bba';

-- Running upgrade 37cc71d417c1 -> 7582a5c9af8e

ALTER TABLE user_movie ADD CONSTRAINT uq_user_movie UNIQUE (user_id, movie_id);

UPDATE alembic_version SET version_num='7582a5c9af8e' WHERE alembic_version.version_num = '37cc71d417c1';

-- Running upgrade 7582a5c9af8e -> ddf528440830

ALTER TABLE user_movie ADD COLUMN title VARCHAR;

ALTER TABLE user_movie ADD COLUMN poster_path VARCHAR;

ALTER TABLE user_movie ADD COLUMN runtime INTEGER;

ALTER TABLE users ADD COLUMN bio VARCHAR(200);

ALTER TABLE users ADD COLUMN avatar_url VARCHAR;

UPDATE alembic_version SET version_num='ddf528440830' WHERE alembic_version.version_num = '7582a5c9af8e';

-- Running upgrade ddf528440830 -> 830c13306c0d

UPDATE alembic_version SET version_num='830c13306c0d' WHERE alembic_version.version_num = 'ddf528440830';

COMMIT;

