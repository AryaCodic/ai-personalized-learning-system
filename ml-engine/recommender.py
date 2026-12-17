import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# 1. Sample Dataset (Courses ka data - ise baad mein CSV ya DB se bhi load kar sakte hain)
data = {
    'course_id': [1, 2, 3, 4, 5],
    'course_name': [
        'Python for Beginners',
        'Advanced Machine Learning & AI',
        'JavaScript & Web Development',
        'Data Analysis with Pandas & SQL',
        'Deep Learning with PyTorch'
    ],
    'category': ['Python', 'AI/ML', 'Web Dev', 'Data Analytics', 'AI/ML'],
    'description': [
        'Learn python programming from scratch variables loops and functions.',
        'Master neural networks scikit-learn and machine learning pipelines.',
        'Build modern web apps using javascript html css and nodejs.',
        'Analyze messy datasets using pandas numpy and write complex sql queries.',
        'Build deep learning models using pytorch and computer vision.'
    ]
}

df = pd.DataFrame(data)


# 2. Recommendation Function jo user ke interest ke hisaab se match karega
def recommend_courses(user_interest, dataframe, top_n=2):
    # TF-IDF Vectorizer text data ko numbers mein convert karta hai
    vectorizer = TfidfVectorizer(stop_words='english')
    course_vectors = vectorizer.fit_transform(dataframe['description'])

    # User ke input ko bhi vector mein convert karo
    user_vector = vectorizer.transform([user_interest])

    # Cosine Similarity nikalo (0 se 1 ke beech match score)
    similarity_scores = cosine_similarity(user_vector, course_vectors).flatten()

    # Top N best matching courses ke index nikal lo
    top_indices = similarity_scores.argsort()[-top_n:][::-1]

    # Result return karo
    recommended = dataframe.iloc[top_indices][['course_name', 'category', 'description']]
    return recommended


# --- Testing the code ---
if __name__ == "__main__":
    user_query = "I want to learn machine learning and neural networks"
    print(f"User Interest: {user_query}\n")
    recommendations = recommend_courses(user_query, df, top_n=2)
    print("Recommended Courses:")
    print(recommendations)
  
