# Suro Bharati Project Manager

A web-based Project Management System developed for Suro Bharati Sangeet Kala Kendra.

## About the Project

Suro Bharati Project Manager is designed to help administrators and team members manage projects, assign tasks, monitor progress, communicate with the team, and organize project documents from one place.

## Features

- User Registration and Login
- Admin and Team Member roles
- Create, Edit and Delete Projects
- Assign Tasks to Team Members
- Set Task Start Dates and Deadlines
- Set Task Priorities: High, Medium and Low
- Track Task Status:
  - To Do
  - In Progress
  - Under Review
  - Completed
- Dashboard with Project and Task Statistics
- Pending and Overdue Task Tracking
- Team Communication and Progress Updates
- Project Document Upload and Management
- Cloud File Storage

## Technologies Used

### Frontend
- HTML5
- CSS3
- JavaScript

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Token (JWT)
- bcryptjs

### File Storage
- Cloudinary
- Multer

## Project Structure

```text
Suro Bharati Project Manager/
│
├── index.html
├── README.md
│
├── assets/
├── css/
│   └── style.css
│
├── js/
│   └── script.js
│
└── backend/
    ├── models/
    ├── routes/
    ├── middleware/
    ├── .env
    ├── server.js
    └── package.json
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Open the Backend Folder

```bash
cd backend
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file inside the backend folder.

Add the following variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Never upload your actual `.env` file or expose your credentials publicly.

### 5. Start the Backend Server

```bash
npm start
```

### 6. Run the Frontend

Open `index.html` using VS Code Live Server.

## User Roles

### Admin

- Create and manage projects
- Assign tasks to team members
- Edit and delete projects and tasks
- View team members
- Manage uploaded documents

### Team Member

- View assigned tasks
- Update task status
- Post project progress updates
- Upload project documents

## Project Workflow

1. Admin logs into the system.
2. Admin creates a project.
3. Admin assigns tasks to registered team members.
4. Team members update their task progress.
5. Team members share project updates.
6. Project documents are uploaded and stored.
7. The dashboard displays project and task progress.

## Project Objective

The main objective of this project is to simplify project planning, task allocation, team collaboration, progress tracking, and document management.

## Project Status

Developed as a practical project management system assignment for Suro Bharati Sangeet Kala Kendra.

## Author

Developed as a software development project.
