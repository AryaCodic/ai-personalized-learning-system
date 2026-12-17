-- database/schema.sql

CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    course_name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    difficulty_level VARCHAR(50) DEFAULT 'Beginner',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sample Courses Data
INSERT INTO courses (course_name, category, description, difficulty_level) VALUES
('Python for Beginners', 'Python', 'Learn python programming from scratch variables loops and functions.', 'Beginner'),
('Advanced Machine Learning & AI', 'AI/ML', 'Master neural networks scikit-learn and machine learning pipelines.', 'Advanced'),
('JavaScript & Web Development', 'Web Dev', 'Build modern web apps using javascript html css and nodejs.', 'Intermediate'),
('Data Analysis with Pandas & SQL', 'Data Analytics', 'Analyze messy datasets using pandas numpy and write complex sql queries.', 'Intermediate'),
('Deep Learning with PyTorch', 'AI/ML', 'Build deep learning models using pytorch and computer vision.', 'Advanced');
