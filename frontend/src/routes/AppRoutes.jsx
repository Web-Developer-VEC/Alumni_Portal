import { Routes, Route } from "react-router-dom";

import LandingPage from "../pages/Landing/LandingPage";
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register"
import AlumniJobFeed from "../pages/posts/PostDetails";
import UploadPost from "../pages/posts/uploadpost";
import FeedbackForm from "../pages/feedback/FeedbackForm";
import Profile from "../pages/common/Profile"

import AlumniApproval from "../pages/admin/AlumniApproval";
import PostApproval from "../pages/admin/PostApproval";

import AdminLayout from "../layouts/AdminLayout";
import AlumniLayout from "../layouts/AlumniLayout";
import StudentLayout from "../layouts/StudentLayout";

import Members from "../pages/common/Members"
import Gallery from "../pages/common/Gallery"
import Notifications from "../pages/common/Notifications"
import Messages from "../pages/common/Messages"
import Events from "../pages/events/event";
import EventDetails from "../pages/events/eventdetails";

import NotFound from "../components/common/NotFound";
import Mentorship from "../pages/alumni/Mentorship";

// import FeedbackForm from "../pages/feedback/FeedbackForm"; 
function AppRoute() {
    return (
        <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/feedback" element={<FeedbackForm />} /> 
            
      

            <Route path="/student" element={<StudentLayout />}>
                <Route index element={<AlumniJobFeed />} />
                <Route path="members" element={<Members />} />
                <Route path="gallery" element={<Gallery />}/>
                <Route path="events" element={<Events />} />
                <Route path="events/:id" element={<EventDetails />} />
                <Route path="profile" element={<Profile/>}/>
                <Route path="profile/:id" element={<Profile/>}/>
                <Route path="notifications" element={<Notifications />} />
                <Route path="messages" element={<Messages />} />
            </Route >

            <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AlumniJobFeed />} />
                <Route path="gallery" element={<Gallery />}/>
                <Route path="members" element={<Members />} />
                <Route path="alumni-approval" element={<AlumniApproval />} />
                <Route path="post-approval" element={<PostApproval />} />
                <Route path="events" element={<Events />} />
                <Route path="events/:id" element={<EventDetails />} />
                <Route path="profile" element={<Profile/>}/>
                <Route path="profile/:id" element={<Profile/>}/>
                <Route path="notifications" element={<Notifications />} />
            </Route>

            <Route path="/alumni" element={<AlumniLayout/>}>
                <Route index element={<AlumniJobFeed />} />
                <Route path="createpost" element={<UploadPost />} />
                <Route path="gallery" element={<Gallery />}/>
                <Route path="members" element={<Members />} />
                <Route path="events" element={<Events />} />
                <Route path="events/:id" element={<EventDetails />} />
                <Route path="mentor" element={<Mentorship />} />
                <Route path="profile" element={<Profile/>}/>
                <Route path="profile/:id" element={<Profile/>}/>
                <Route path="notifications" element={<Notifications />} />
                <Route path="messages" element={<Messages />} />
                
            </Route>
            
            <Route path="*" element={<NotFound />} />
        </Routes>
    );
}

export default AppRoute;